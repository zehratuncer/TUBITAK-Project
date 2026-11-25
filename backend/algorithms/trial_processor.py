import numpy as np
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session

from backend.models import Trial, GazeSample, Fixation, Saccade, DerivedFeature, QualityEvent, Session as DBSession, Video
from backend.algorithms.gaze_metrics import detect_fixations_idt, calculate_saccades

def calculate_gaze_entropy(samples: List[Dict[str, Any]], grid_size: int = 10) -> float:
    """
    Bakış dağılımının 2B grid üzerindeki Shannon entropisini hesaplar.
    Normalize koordinatlar (0-1) grid_size x grid_size hücrelere bölünür.
    """
    valid = [s for s in samples if s.get("gaze_confidence", 1.0) >= 0.5]
    if not valid:
        return 0.0

    counts = np.zeros((grid_size, grid_size), dtype=np.float64)
    for s in valid:
        x_norm = s.get("gaze_x_normalized", 0.5)
        y_norm = s.get("gaze_y_normalized", 0.5)
        # 0.0 - 1.0 aralığını grid indeksine eşle
        gx = int(np.clip(np.floor(x_norm * grid_size), 0, grid_size - 1))
        gy = int(np.clip(np.floor(y_norm * grid_size), 0, grid_size - 1))
        counts[gy, gx] += 1.0

    total = np.sum(counts)
    if total == 0:
        return 0.0

    probs = counts[counts > 0] / total
    entropy = -np.sum(probs * np.log2(probs))
    return float(round(entropy, 2))

def process_trial_metrics(trial_id: str, db: Session) -> Optional[DerivedFeature]:
    """
    Her video denemesi tamamlandığında kaydedilen ham bakış örneklerinden (gaze_samples):
    1. I-DT algoritması ile fiksasyonları ve ardışık fiksasyonlardan sakkadları hesaplar,
    2. Fixation ve Saccade tablolarına kaydeder,
    3. valid_samples_ratio, kalite olayları ve tüm DerivedFeature alanlarını türetip kaydeder,
    4. Kalite eşiği altında kalan denemeleri açıklanabilir dışlama nedenleriyle (exclusion_reason) işaretler.
    """
    trial = db.query(Trial).filter(Trial.id == trial_id).first()
    if not trial:
        return None

    session_obj = db.query(DBSession).filter(DBSession.id == trial.session_id).first()
    video_obj = db.query(Video).filter(Video.id == trial.video_id).first()

    screen_w = session_obj.screen_width if session_obj and session_obj.screen_width else 1920
    screen_h = session_obj.screen_height if session_obj and session_obj.screen_height else 1080

    gaze_samples_db = (
        db.query(GazeSample)
        .filter(GazeSample.trial_id == trial_id)
        .order_by(GazeSample.timestamp_ms)
        .all()
    )

    sample_dicts = []
    for s in gaze_samples_db:
        sample_dicts.append({
            "timestamp_ms": s.timestamp_ms,
            "video_timestamp_ms": s.video_timestamp_ms,
            "gaze_x_px": s.gaze_x_px,
            "gaze_y_px": s.gaze_y_px,
            "gaze_x_normalized": s.gaze_x_normalized,
            "gaze_y_normalized": s.gaze_y_normalized,
            "gaze_confidence": s.gaze_confidence,
            "face_detected": s.face_detected,
            "left_eye_open_prob": s.left_eye_open_prob,
            "right_eye_open_prob": s.right_eye_open_prob,
            "blink_event": s.blink_event,
            "relative_pupil_index": s.relative_pupil_index,
            "tab_visibility_state": s.tab_visibility_state
        })

    total_samples = len(sample_dicts)
    valid_samples = [s for s in sample_dicts if s["gaze_confidence"] >= 0.5 and s.get("face_detected", True)]
    valid_ratio = round(len(valid_samples) / total_samples, 4) if total_samples > 0 else 0.0

    # Mevcut fiksasyon ve sakkadları temizle (tekrar çağrılırsa idempotency için)
    db.query(Fixation).filter(Fixation.trial_id == trial_id).delete()
    db.query(Saccade).filter(Saccade.trial_id == trial_id).delete()

    # 1. I-DT Fiksasyon ve Sakkad Tespiti
    try:
        fixations = detect_fixations_idt(
            sample_dicts,
            screen_width=screen_w,
            screen_height=screen_h,
            min_duration_ms=100.0,
            dispersion_threshold_px=65.0
        )
        saccades = calculate_saccades(fixations, screen_width=screen_w, screen_height=screen_h)

        for fix in fixations:
            db.add(Fixation(trial_id=trial_id, **fix))

        for sac in saccades:
            db.add(Saccade(trial_id=trial_id, **sac))
    except Exception as e:
        fixations = []
        saccades = []

    # Kalite Olayları
    quality_events_count = (
        db.query(QualityEvent)
        .filter(QualityEvent.trial_id == trial_id)
        .count()
    )

    # Otomatik kalite kontrolü ve açıklanabilir dışlama nedenleri
    exclusion_reasons = []
    if total_samples == 0:
        exclusion_reasons.append("Hiç bakış verisi kaydedilmedi (0 örnek).")
    elif valid_ratio < 0.70:
        val_pct = round(valid_ratio * 100, 1)
        exclusion_reasons.append(f"Yetersiz geçerli örnek oranı: %{val_pct} (Eşik: %70.0).")

    # Eğer oturum kalibrasyonu başarısız ise
    if session_obj and session_obj.calibration_score is not None and session_obj.calibration_score < 80.0:
        exclusion_reasons.append(f"Düşük oturum kalibrasyon skoru: %{session_obj.calibration_score} (Eşik: %80.0).")

    # Yüz kaybı veya sekme değiştirme gibi kritik kalite olayları yoğunsa
    face_lost_events = (
        db.query(QualityEvent)
        .filter(QualityEvent.trial_id == trial_id, QualityEvent.event_type.in_(["face_lost", "tab_hidden"]))
        .count()
    )
    if face_lost_events >= 3:
        exclusion_reasons.append(f"Yüksek odak kaybı/yüz kaybı olayı sayısı: {face_lost_events}.")

    trial.valid_samples_ratio = valid_ratio
    if exclusion_reasons:
        trial.is_valid = False
        trial.exclusion_reason = " | ".join(exclusion_reasons)
    else:
        trial.is_valid = True
        trial.exclusion_reason = None

    # İstatistiksel özniteliklerin türetilmesi
    fix_durs = [f["duration_ms"] for f in fixations]
    avg_fix = float(np.mean(fix_durs)) if fix_durs else 0.0
    med_fix = float(np.median(fix_durs)) if fix_durs else 0.0
    tot_fix = float(np.sum(fix_durs)) if fix_durs else 0.0

    avg_vel = float(np.mean([s["estimated_velocity"] for s in saccades])) if saccades else 0.0

    pupils = [s["relative_pupil_index"] for s in sample_dicts if s.get("relative_pupil_index") is not None]
    avg_pupil = round(float(np.mean(pupils)), 3) if pupils else None
    pupil_var = round(float(np.std(pupils)), 3) if pupils else None

    # Blink analizi
    blink_count = sum(1 for s in sample_dicts if s.get("blink_event", False))
    # Süre hesabı (ms cinsinden toplam süre)
    if sample_dicts and sample_dicts[-1]["timestamp_ms"] > sample_dicts[0]["timestamp_ms"]:
        duration_sec = (sample_dicts[-1]["timestamp_ms"] - sample_dicts[0]["timestamp_ms"]) / 1000.0
    elif video_obj and video_obj.duration_seconds and video_obj.duration_seconds > 0:
        duration_sec = float(video_obj.duration_seconds)
    else:
        duration_sec = 1.0

    duration_sec = max(1.0, duration_sec)
    blinks_per_min = round((blink_count / duration_sec) * 60.0, 1)

    # Ekran merkezi oranı (merkeze 20% yakınlık)
    center_count = 0
    for s in valid_samples:
        xn = s.get("gaze_x_normalized")
        yn = s.get("gaze_y_normalized")
        if xn is not None and yn is not None:
            if 0.3 <= xn <= 0.7 and 0.3 <= yn <= 0.7:
                center_count += 1
    screen_center_ratio = round(center_count / len(valid_samples), 3) if valid_samples else 0.0

    entropy = calculate_gaze_entropy(sample_dicts)

    # Tamamlanma oranı
    video_dur = float(video_obj.duration_seconds) if video_obj and video_obj.duration_seconds else duration_sec
    completion_rate = min(1.0, round(duration_sec / max(1.0, video_dur), 2)) if video_dur > 0 else 1.0

    # DerivedFeature upsert
    existing_derived = db.query(DerivedFeature).filter(DerivedFeature.trial_id == trial_id).first()
    if existing_derived:
        derived = existing_derived
    else:
        derived = DerivedFeature(trial_id=trial_id)
        db.add(derived)

    derived.valid_sample_ratio = valid_ratio
    derived.total_fixations_count = len(fixations)
    derived.avg_fixation_duration_ms = round(avg_fix, 1)
    derived.median_fixation_duration_ms = round(med_fix, 1)
    derived.total_fixation_duration_ms = round(tot_fix, 1)
    derived.total_saccades_count = len(saccades)
    derived.avg_saccade_velocity = round(avg_vel, 1)
    derived.avg_relative_pupil_index = avg_pupil
    derived.pupil_variability = pupil_var
    derived.blink_count = blink_count
    derived.blinks_per_minute = blinks_per_min
    derived.screen_center_ratio = screen_center_ratio
    derived.gaze_entropy = entropy
    derived.video_completion_rate = completion_rate
    derived.quality_events_count = quality_events_count

    db.commit()
    db.refresh(trial)
    db.refresh(derived)
    return derived
