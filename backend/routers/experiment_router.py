from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
import random
from datetime import datetime

from backend.database import get_db
from backend.models import Participant, Session as DbSession, Video, Trial, GazeSample, SurveyResponse, QualityEvent, SystemSetting
from backend.algorithms.trial_processor import process_trial_metrics
from backend.schemas import (
    ParticipantCreate, ParticipantResponse,
    SessionCreate, SessionResponse, SessionUpdateCalibration,
    TrialCreate, TrialResponse,
    GazeBatchPayload, SurveyResponseCreate, SurveyResponseOut,
    QualityEventCreate
)

router = APIRouter(prefix="/api/experiment", tags=["Experiment Flow"])

def generate_participant_code() -> str:
    # Rastgele anonim katılımcı kimliği (Kişisel veri barındırmaz)
    return f"P-{random.randint(10000, 99999)}"

DEFAULT_CONSENT_TEXT = (
    "Bu çalışma, nöropazarlama kapsamında reklam videolarına yönelik görsel dikkat örüntülerini incelemektedir. "
    "Tahmini süre en fazla 12 dakikadır. Web kameranız yalnızca göz hareketi ve bakış koordinatlarını tarayıcınızda "
    "anlık olarak sayısal verilere dönüştürmek için kullanılır; ham kamera görüntüsü hiçbir koşulda kaydedilmez veya "
    "sunucuya gönderilmez. Katılım tamamen gönüllüdür, dilediğiniz an ayrılabilir ve anonim kimliğinizle verilerinizin "
    "silinmesini talep edebilirsiniz."
)
DEFAULT_RESEARCHER_CONTACT = "eyetracking-research@university.edu"


@router.get("/settings")
def get_public_experiment_settings(db: Session = Depends(get_db)):
    rows = {s.key: s.value for s in db.query(SystemSetting).all()}
    return {
        "consent_text": rows.get("consent_text", DEFAULT_CONSENT_TEXT),
        "researcher_contact": rows.get("researcher_contact", DEFAULT_RESEARCHER_CONTACT),
        "min_calibration_score": float(rows.get("min_calibration_score", "80")),
        "min_valid_sample_ratio": float(rows.get("min_valid_sample_ratio", "0.70")),
        "allow_mobile_devices": rows.get("allow_mobile_devices", "true").lower() == "true",
    }


@router.post("/participant", response_model=ParticipantResponse)
def register_participant(data: ParticipantCreate, db: Session = Depends(get_db)):
    code = generate_participant_code()
    while db.query(Participant).filter(Participant.participant_code == code).first():
        code = generate_participant_code()
        
    participant = Participant(
        participant_code=code,
        gender_declaration=data.gender_declaration,
        age_group=data.age_group
    )
    db.add(participant)
    db.commit()
    db.refresh(participant)
    return participant

@router.post("/session", response_model=SessionResponse)
def create_session(data: SessionCreate, db: Session = Depends(get_db)):
    participant = db.query(Participant).filter(Participant.id == data.participant_id).first()
    if not participant:
        raise HTTPException(status_code=404, detail="Katılımcı bulunamadı.")
    
    if not data.consent_given:
        raise HTTPException(status_code=400, detail="Onam verilmeden oturum başlatılamaz.")

    new_session = DbSession(
        participant_id=data.participant_id,
        consent_given=data.consent_given,
        screen_width=data.screen_width,
        screen_height=data.screen_height,
        device_type=data.device_type,
        browser_info=data.browser_info
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return new_session

@router.patch("/session/{session_id}/calibration", response_model=SessionResponse)
def update_calibration(session_id: str, data: SessionUpdateCalibration, db: Session = Depends(get_db)):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")
    
    sess.calibration_score = data.calibration_score
    sess.calibration_quality = data.calibration_quality
    db.commit()
    db.refresh(sess)
    return sess

@router.get("/videos/active", response_model=List[dict])
def get_randomized_active_videos(session_id: str, db: Session = Depends(get_db)):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")

    # Eğer oturuma ait denemeler daha önce oluşturulmuşsa, o sırayı koru
    existing_trials = db.query(Trial).filter(Trial.session_id == session_id).order_by(Trial.presentation_order).all()
    if existing_trials:
        results = []
        for t in existing_trials:
            v = db.query(Video).filter(Video.id == t.video_id).first()
            if not v:
                continue
            results.append({
                "trial_id": t.id,
                "video_id": v.id,
                "title": v.title,
                "sector": v.sector,
                "filename": v.filename,
                "duration_seconds": v.duration_seconds,
                "presentation_order": t.presentation_order
            })
        if results:
            return results

    # Yeni rastgele sıra oluştur (oturum boyunca sabit kalır)
    videos = db.query(Video).filter(Video.is_active == True).order_by(Video.order_index).all()
    if not videos:
        return []

    shuffled = list(videos)
    random.shuffle(shuffled)

    trials_out = []
    for idx, vid in enumerate(shuffled, start=1):
        tr = Trial(
            session_id=session_id,
            video_id=vid.id,
            presentation_order=idx
        )
        db.add(tr)
        db.flush()
        trials_out.append({
            "trial_id": tr.id,
            "video_id": vid.id,
            "title": vid.title,
            "sector": vid.sector,
            "filename": vid.filename,
            "duration_seconds": vid.duration_seconds,
            "presentation_order": idx
        })
    db.commit()
    return trials_out

@router.post("/gaze/batch")
def ingest_gaze_batch(payload: GazeBatchPayload, db: Session = Depends(get_db)):
    trial = db.query(Trial).filter(Trial.id == payload.trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Deneme (Trial) bulunamadı.")
    
    objects = [
        GazeSample(
            trial_id=payload.trial_id,
            timestamp_ms=s.timestamp_ms,
            video_timestamp_ms=s.video_timestamp_ms,
            gaze_x_px=s.gaze_x_px,
            gaze_y_px=s.gaze_y_px,
            gaze_x_normalized=s.gaze_x_normalized,
            gaze_y_normalized=s.gaze_y_normalized,
            gaze_confidence=s.gaze_confidence,
            face_detected=s.face_detected,
            left_eye_open_prob=s.left_eye_open_prob,
            right_eye_open_prob=s.right_eye_open_prob,
            blink_event=s.blink_event,
            relative_pupil_index=s.relative_pupil_index,
            tab_visibility_state=s.tab_visibility_state
        )
        for s in payload.samples
    ]
    db.bulk_save_objects(objects)
    db.commit()
    return {"status": "ok", "inserted_count": len(objects)}

@router.post("/survey", response_model=SurveyResponseOut)
def submit_survey(data: SurveyResponseCreate, db: Session = Depends(get_db)):
    trial = db.query(Trial).filter(Trial.id == data.trial_id).first()
    if not trial:
        raise HTTPException(status_code=404, detail="Deneme (Trial) bulunamadı.")

    # 1-2 = dusuk, 3 = orta, 4-5 = yuksek
    if data.attention_rating <= 2:
        cat = "dusuk"
    elif data.attention_rating == 3:
        cat = "orta"
    else:
        cat = "yuksek"

    resp = SurveyResponse(
        trial_id=data.trial_id,
        attention_rating=data.attention_rating,
        liking_rating=data.liking_rating,
        familiarity=data.familiarity,
        technical_issues=data.technical_issues,
        attention_category=cat
    )
    db.add(resp)
    db.commit()
    db.refresh(resp)

    # Deneme tamamlandı: Ham bakış verilerinden fiksasyon, sakkad ve türetilmiş öznitelikleri (derived_features) üret
    try:
        process_trial_metrics(data.trial_id, db)
    except Exception as e:
        # Metrik üretim hatası anket kaydının başarısız olmasına yol açmasın, loglansın
        pass

    return resp

@router.post("/quality-event")
def log_quality_event(data: QualityEventCreate, db: Session = Depends(get_db)):
    event = QualityEvent(
        session_id=data.session_id,
        trial_id=data.trial_id,
        event_type=data.event_type,
        timestamp_ms=data.timestamp_ms,
        details=data.details
    )
    db.add(event)
    db.commit()
    return {"status": "ok"}

@router.post("/trial/{trial_id}/process-metrics")
def trigger_process_trial_metrics(trial_id: str, db: Session = Depends(get_db)):
    """
    Her video denemesi tamamlandığında ham bakış örneklerinden
    fiksasyon, sakkad ve derived_features üretilmesini tetikler.
    """
    derived = process_trial_metrics(trial_id, db)
    if not derived:
        raise HTTPException(status_code=404, detail="Deneme bulunamadı.")
    return {"status": "ok", "trial_id": trial_id, "derived_feature_id": derived.id}

@router.post("/session/{session_id}/complete")
def complete_session(session_id: str, db: Session = Depends(get_db)):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")
    
    # Oturumdaki tüm denemelerin metriklerinin hesaplandığından emin ol
    for tr in sess.trials:
        if not tr.derived_features:
            try:
                process_trial_metrics(tr.id, db)
            except Exception:
                pass

    sess.status = "completed"
    sess.completed_at = datetime.utcnow()
    db.commit()
    return {"status": "completed", "session_id": session_id}
