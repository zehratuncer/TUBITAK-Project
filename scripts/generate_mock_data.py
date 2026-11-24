"""
Synthetic / Mock Data Generator for Academic Eye-Tracking Neuromarketing Study.
Generates 64 participants with realistic webcam eye-tracking trajectories,
fixations, saccades, micro-surveys, and quality events across 9 advertisements.

Academic study details:
- 64 volunteers (balanced gender: kadin, erkek; age: 18-45)
- 9 video advertisements in random order
- Realistic eye movements (fixations, saccades, blinks, relative pupil index)
- Natural variance, outliers, and quality variations (<80% calib, <70% valid ratio)
- Can be seeded directly into SQLite database or exported to CSV.
"""

import sys
import os
import random
import uuid
import numpy as np
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional

# Add project root to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.database import SessionLocal, engine, Base
from backend.models import (
    Participant, Session, Video, Trial, GazeSample,
    Fixation, Saccade, SurveyResponse, QualityEvent, DerivedFeature
)
from backend.algorithms.gaze_metrics import detect_fixations_idt, calculate_saccades

AGE_GROUPS = ["18-20", "21-24", "25-30", "31-45"]
GENDERS = ["kadin", "erkek", "kadin", "erkek"] # Balanced representation

def generate_realistic_mock_data(
    num_participants: int = 64,
    db_session: Optional[Any] = None
) -> Dict[str, Any]:
    """
    Generates and seeds synthetic experimental data for 64 participants.
    """
    db = db_session if db_session else SessionLocal()
    try:
        # 1. Fetch active videos from database
        videos = db.query(Video).filter(Video.is_active == True).order_by(Video.order_index).all()
        if not videos:
            print("Uyarı: Veritabanında aktif video bulunamadı. Lütfen önce backend tohum verilerini yükleyin.")
            return {"error": "Aktif video bulunamadı"}

        print(f"64 Katılımcılık Gerçekçi Sentetik Veri Üretimi Başlıyor ({len(videos)} Video)...")
        np.random.seed(42)
        random.seed(42)

        created_participants = 0
        created_trials = 0
        created_samples_count = 0

        for p_idx in range(1, num_participants + 1):
            p_code = f"P-{random.randint(10000, 99999)}"
            gender = GENDERS[(p_idx - 1) % len(GENDERS)]
            age = random.choice(AGE_GROUPS)

            participant = Participant(
                participant_code=p_code,
                gender_declaration=gender,
                age_group=age,
                created_at=datetime.utcnow() - timedelta(days=random.randint(1, 30))
            )
            db.add(participant)
            db.flush()

            # Calibration score: ~%90 of participants pass with >= 80%, ~%10 fail (<80%)
            has_good_calib = random.random() > 0.08
            if has_good_calib:
                calib_score = round(random.uniform(81.0, 96.5), 1)
                calib_quality = "iyi" if calib_score >= 88 else "orta"
            else:
                calib_score = round(random.uniform(60.0, 78.5), 1)
                calib_quality = "yetersiz"

            session_obj = Session(
                participant_id=participant.id,
                consent_given=True,
                consent_timestamp=participant.created_at,
                screen_width=1920,
                screen_height=1080,
                device_type="desktop" if random.random() > 0.25 else "laptop",
                browser_info="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
                calibration_score=calib_score,
                calibration_quality=calib_quality,
                status="completed",
                quality_status="veri_gecerli" if has_good_calib else "inceleme_gerekli",
                created_at=participant.created_at,
                completed_at=participant.created_at + timedelta(minutes=random.randint(9, 14))
            )
            db.add(session_obj)
            db.flush()

            # Randomize video presentation order (Latin Square / Random Permutation)
            shuffled_videos = list(videos)
            random.shuffle(shuffled_videos)

            for order_idx, video in enumerate(shuffled_videos, start=1):
                # Valid samples ratio: mostly >= 75%, small fraction has low ratio (<70%)
                is_low_quality_trial = random.random() < 0.05
                valid_ratio = round(random.uniform(0.45, 0.68) if is_low_quality_trial else random.uniform(0.78, 0.96), 3)

                trial = Trial(
                    session_id=session_obj.id,
                    video_id=video.id,
                    presentation_order=order_idx,
                    valid_samples_ratio=valid_ratio,
                    is_valid=not is_low_quality_trial,
                    created_at=session_obj.created_at + timedelta(seconds=order_idx * 75)
                )
                db.add(trial)
                db.flush()
                created_trials += 1

                # Generate eye movements
                duration_sec = video.duration_seconds
                fps = 30 # standard webcam fps
                total_frames = int(duration_sec * fps)
                
                # Center of screen with natural drifting
                center_x, center_y = 960.0, 540.0
                curr_x, curr_y = center_x, center_y
                fix_remaining_frames = 0
                target_x, target_y = center_x, center_y
                
                samples_to_insert = []
                sample_dicts = []

                # Baseline pupil
                baseline_pupil = 1.0

                for f_i in range(total_frames):
                    t_ms = f_i * (1000.0 / fps)
                    
                    # Fixation state machine
                    if fix_remaining_frames <= 0:
                        # Pick new fixation point on screen
                        fix_remaining_frames = random.randint(6, 18) # 200 - 600 ms
                        target_x = np.clip(np.random.normal(center_x, 320), 100, 1820)
                        target_y = np.clip(np.random.normal(center_y, 220), 100, 980)

                    # Micro jitter
                    curr_x = target_x + np.random.normal(0, 4.0)
                    curr_y = target_y + np.random.normal(0, 4.0)
                    fix_remaining_frames -= 1

                    # Blink simulation (every 3-5 seconds for 3-4 frames)
                    is_blink = (f_i % random.randint(90, 150)) in [0, 1, 2]
                    eye_prob = 0.05 if is_blink else 0.98

                    # Relative pupil ratio variation
                    pupil_index = baseline_pupil + np.sin(f_i / 20.0) * 0.06 + np.random.normal(0, 0.02)
                    conf = 0.92 if not is_low_quality_trial else (0.45 if random.random() < 0.35 else 0.85)

                    s_dict = {
                        "timestamp_ms": float(t_ms),
                        "video_timestamp_ms": float(t_ms),
                        "gaze_x_px": round(curr_x, 1),
                        "gaze_y_px": round(curr_y, 1),
                        "gaze_x_normalized": round(curr_x / 1920.0, 4),
                        "gaze_y_normalized": round(curr_y / 1080.0, 4),
                        "gaze_confidence": round(conf, 2),
                        "face_detected": True,
                        "left_eye_open_prob": eye_prob,
                        "right_eye_open_prob": eye_prob,
                        "blink_event": is_blink,
                        "relative_pupil_index": round(pupil_index, 3),
                        "tab_visibility_state": "visible"
                    }
                    sample_dicts.append(s_dict)

                    # To prevent SQLite bloat in large mock run, store subsample (every 3rd frame) in raw table
                    if f_i % 3 == 0:
                        samples_to_insert.append(GazeSample(
                            trial_id=trial.id,
                            **s_dict
                        ))

                db.bulk_save_objects(samples_to_insert)
                created_samples_count += len(samples_to_insert)

                # Detect Fixations (I-DT) & Saccades
                fixations = detect_fixations_idt(sample_dicts, min_duration_ms=100.0, dispersion_threshold_px=65.0)
                saccades = calculate_saccades(fixations)

                for fix in fixations:
                    db.add(Fixation(trial_id=trial.id, **fix))

                for sac in saccades:
                    db.add(Saccade(trial_id=trial.id, **sac))

                # Survey Response
                # Gender and sector slight interaction to test ANOVA/t-test realism
                base_attention = 3
                if gender == "kadin" and video.sector == "kozmetik":
                    base_attention = random.choice([4, 5, 5, 3])
                elif gender == "erkek" and video.sector == "teknoloji":
                    base_attention = random.choice([4, 5, 4, 3])
                else:
                    base_attention = random.choice([1, 2, 3, 4, 5])

                att_category = "dusuk" if base_attention in [1, 2] else ("orta" if base_attention == 3 else "yuksek")

                survey = SurveyResponse(
                    trial_id=trial.id,
                    attention_rating=base_attention,
                    liking_rating=random.randint(1, 5),
                    familiarity=random.choice(["hayir", "hayir", "evet", "emin_degilim"]),
                    technical_issues=is_low_quality_trial,
                    attention_category=att_category
                )
                db.add(survey)

                # Quality events if problematic
                if is_low_quality_trial:
                    db.add(QualityEvent(
                        session_id=session_obj.id,
                        trial_id=trial.id,
                        event_type="low_confidence",
                        timestamp_ms=2500.0,
                        details="Yetersiz ışık veya hareket kaynaklı düşük bakış güvenilirliği"
                    ))

                # Derived features
                fix_durs = [f["duration_ms"] for f in fixations]
                avg_fix = float(np.mean(fix_durs)) if fix_durs else 0.0
                med_fix = float(np.median(fix_durs)) if fix_durs else 0.0
                tot_fix = float(np.sum(fix_durs)) if fix_durs else 0.0
                avg_vel = float(np.mean([s["estimated_velocity"] for s in saccades])) if saccades else 0.0
                pupils = [s["relative_pupil_index"] for s in sample_dicts if s["relative_pupil_index"]]

                derived = DerivedFeature(
                    trial_id=trial.id,
                    valid_sample_ratio=valid_ratio,
                    total_fixations_count=len(fixations),
                    avg_fixation_duration_ms=round(avg_fix, 1),
                    median_fixation_duration_ms=round(med_fix, 1),
                    total_fixation_duration_ms=round(tot_fix, 1),
                    total_saccades_count=len(saccades),
                    avg_saccade_velocity=round(avg_vel, 1),
                    avg_relative_pupil_index=round(float(np.mean(pupils)), 3) if pupils else 1.0,
                    pupil_variability=round(float(np.std(pupils)), 3) if pupils else 0.05,
                    blink_count=random.randint(3, 8),
                    blinks_per_minute=round(random.uniform(10.0, 18.0), 1),
                    screen_center_ratio=round(random.uniform(0.55, 0.85), 3),
                    gaze_entropy=round(random.uniform(2.8, 4.2), 2),
                    video_completion_rate=1.0,
                    quality_events_count=1 if is_low_quality_trial else 0
                )
                db.add(derived)

            created_participants += 1
            if created_participants % 8 == 0:
                print(f"İlerleme: {created_participants}/{num_participants} katılımcı oluşturuldu...")
                db.commit()

        db.commit()
        print("Tüm sentetik veri başarıyla oluşturuldu ve veritabanına kaydedildi!")
        return {
            "status": "success",
            "participants": created_participants,
            "trials": created_trials,
            "samples": created_samples_count
        }
    except Exception as e:
        db.rollback()
        print(f"Hata oluştu: {str(e)}")
        raise e
    finally:
        if not db_session:
            db.close()

if __name__ == "__main__":
    generate_realistic_mock_data(64)
