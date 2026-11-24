from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
import io
import csv

from backend.database import get_db
from backend.models import (
    Participant, Session as DbSession, Video, Trial,
    GazeSample, Fixation, Saccade, SurveyResponse, QualityEvent, DerivedFeature
)
from backend.schemas import VideoCreate, VideoResponse, SessionStatusUpdate
from backend.routers.auth_router import get_current_admin

router = APIRouter(prefix="/api/admin", tags=["Admin Operations"])

@router.get("/sessions")
def list_sessions(
    gender: Optional[str] = None,
    quality: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    query = db.query(DbSession).join(Participant)
    if gender:
        query = query.filter(Participant.gender_declaration == gender)
    if quality:
        query = query.filter(DbSession.quality_status == quality)
    if status:
        query = query.filter(DbSession.status == status)

    sessions = query.all()
    results = []
    for s in sessions:
        results.append({
            "session_id": s.id,
            "participant_code": s.participant.participant_code,
            "gender_declaration": s.participant.gender_declaration,
            "age_group": s.participant.age_group,
            "calibration_score": s.calibration_score,
            "calibration_quality": s.calibration_quality,
            "status": s.status,
            "quality_status": s.quality_status,
            "quality_notes": s.quality_notes,
            "created_at": s.created_at,
            "completed_at": s.completed_at,
            "trials_count": len(s.trials)
        })
    return results

@router.patch("/session/{session_id}/quality")
def update_session_quality(
    session_id: str,
    data: SessionStatusUpdate,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")
    sess.quality_status = data.quality_status
    if data.quality_notes is not None:
        sess.quality_notes = data.quality_notes
    db.commit()
    return {"message": "Kalite durumu güncellendi."}

@router.delete("/session/{session_id}")
def delete_session(
    session_id: str,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")
    
    # Katılımcıyı ve ilişkili tüm oturum/deneme/ölçüm verilerini cascade ile sil
    participant = sess.participant
    db.delete(sess)
    if participant and len(participant.sessions) <= 1:
        db.delete(participant)
    db.commit()
    return {"message": "Oturum ve ilişkili veriler kalıcı olarak silindi."}

# --- Video CRUD ---
@router.get("/videos", response_model=List[VideoResponse])
def get_videos(db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    return db.query(Video).order_by(Video.order_index).all()

@router.post("/videos", response_model=VideoResponse)
def create_video(data: VideoCreate, db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    v = Video(**data.dict())
    db.add(v)
    db.commit()
    db.refresh(v)
    return v

# --- CSV Export Engine ---
@router.get("/export/{report_type}")
def export_csv(
    report_type: str,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    output = io.StringIO()
    writer = csv.writer(output)

    if report_type == "participant_sessions":
        writer.writerow([
            "session_id", "participant_code", "gender_declaration", "age_group",
            "consent_given", "screen_width", "screen_height", "device_type",
            "calibration_score", "calibration_quality", "status", "quality_status",
            "created_at", "completed_at"
        ])
        for s in db.query(DbSession).join(Participant).all():
            writer.writerow([
                s.id, s.participant.participant_code, s.participant.gender_declaration, s.participant.age_group,
                s.consent_given, s.screen_width, s.screen_height, s.device_type,
                s.calibration_score, s.calibration_quality, s.status, s.quality_status,
                s.created_at, s.completed_at
            ])

    elif report_type == "survey_responses":
        writer.writerow([
            "survey_id", "trial_id", "session_id", "participant_code", "video_id", "video_title", "sector",
            "attention_rating", "liking_rating", "familiarity", "technical_issues", "attention_category"
        ])
        for sr in db.query(SurveyResponse).join(Trial).all():
            trial = sr.trial
            sess = trial.session
            video = trial.video
            writer.writerow([
                sr.id, sr.trial_id, sess.id, sess.participant.participant_code, video.id, video.title, video.sector,
                sr.attention_rating, sr.liking_rating, sr.familiarity, sr.technical_issues, sr.attention_category
            ])

    elif report_type == "quality_report":
        writer.writerow([
            "event_id", "session_id", "trial_id", "event_type", "timestamp_ms", "details", "created_at"
        ])
        for qe in db.query(QualityEvent).all():
            writer.writerow([
                qe.id, qe.session_id, qe.trial_id, qe.event_type, qe.timestamp_ms, qe.details, qe.created_at
            ])

    elif report_type == "gaze_samples":
        writer.writerow([
            "sample_id", "trial_id", "timestamp_ms", "video_timestamp_ms",
            "gaze_x_px", "gaze_y_px", "gaze_x_normalized", "gaze_y_normalized",
            "gaze_confidence", "face_detected", "blink_event", "relative_pupil_index"
        ])
        # Stream first 10,000 for quick export test
        for gs in db.query(GazeSample).limit(10000).all():
            writer.writerow([
                gs.id, gs.trial_id, gs.timestamp_ms, gs.video_timestamp_ms,
                gs.gaze_x_px, gs.gaze_y_px, gs.gaze_x_normalized, gs.gaze_y_normalized,
                gs.gaze_confidence, gs.face_detected, gs.blink_event, gs.relative_pupil_index
            ])
    else:
        raise HTTPException(status_code=400, detail=f"Bilinmeyen rapor türü: {report_type}")

    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={report_type}.csv"}
    )
