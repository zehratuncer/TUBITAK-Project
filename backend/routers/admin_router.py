from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta
import io
import csv
import shutil
from pathlib import Path

from backend.database import get_db
from backend.seeds import get_video_duration_seconds, sync_data_videos
from backend.models import (
    Participant, Session as DbSession, Video, Trial,
    GazeSample, Fixation, Saccade, SurveyResponse, QualityEvent, DerivedFeature,
    SystemSetting, QualityAuditLog
)
from backend.schemas import VideoCreate, VideoUpdate, VideoResponse, SessionStatusUpdate, SystemSettingsPayload
from backend.routers.auth_router import get_current_admin
from backend.routers.experiment_router import DEFAULT_CONSENT_TEXT, DEFAULT_RESEARCHER_CONTACT

router = APIRouter(prefix="/api/admin", tags=["Admin Operations"])
VIDEO_DIR = Path(__file__).resolve().parents[2] / "data" / "videos"
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov"}

def _parse_date_bounds(date_from: Optional[str], date_to: Optional[str]):
    start_dt = None
    end_dt = None
    if date_from:
        try:
            start_dt = datetime.strptime(date_from, "%Y-%m-%d")
        except ValueError:
            pass
    if date_to:
        try:
            end_dt = datetime.strptime(date_to, "%Y-%m-%d") + timedelta(days=1)
        except ValueError:
            pass
    return start_dt, end_dt


@router.get("/sessions")
def list_sessions(
    gender: Optional[str] = None,
    quality: Optional[str] = None,
    status: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    video_id: Optional[str] = None,
    sector: Optional[str] = None,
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

    start_dt, end_dt = _parse_date_bounds(date_from, date_to)
    if start_dt:
        query = query.filter(DbSession.created_at >= start_dt)
    if end_dt:
        query = query.filter(DbSession.created_at < end_dt)

    if video_id or sector:
        query = query.join(Trial, Trial.session_id == DbSession.id)
        if video_id:
            query = query.filter(Trial.video_id == video_id)
        if sector:
            query = query.join(Video, Video.id == Trial.video_id).filter(Video.sector == sector)
        query = query.distinct()

    sessions = query.order_by(DbSession.created_at.desc()).all()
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


@router.get("/session/{session_id}/detail")
def get_session_detail(
    session_id: str,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    sess = db.query(DbSession).filter(DbSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Oturum bulunamadı.")

    trials_out = []
    for t in sorted(sess.trials, key=lambda x: x.presentation_order):
        v = db.query(Video).filter(Video.id == t.video_id).first()
        df = t.derived_features
        sr = t.survey_response
        trials_out.append({
            "trial_id": t.id,
            "presentation_order": t.presentation_order,
            "video_id": t.video_id,
            "video_title": v.title if v else "Bilinmeyen Video",
            "sector": v.sector if v else "-",
            "valid_samples_ratio": t.valid_samples_ratio,
            "is_valid": t.is_valid,
            "exclusion_reason": t.exclusion_reason,
            "derived_features": {
                "total_fixations_count": df.total_fixations_count,
                "avg_fixation_duration_ms": round(df.avg_fixation_duration_ms, 1),
                "total_saccades_count": df.total_saccades_count,
                "avg_saccade_velocity": round(df.avg_saccade_velocity, 1),
                "blink_count": df.blink_count,
                "gaze_entropy": round(df.gaze_entropy, 3),
            } if df else None,
            "survey_response": {
                "attention_rating": sr.attention_rating,
                "attention_category": sr.attention_category,
                "liking_rating": sr.liking_rating,
                "familiarity": sr.familiarity,
                "technical_issues": sr.technical_issues,
            } if sr else None,
        })

    audit_logs = (
        db.query(QualityAuditLog)
        .filter(QualityAuditLog.session_id == session_id)
        .order_by(QualityAuditLog.changed_at.desc())
        .all()
    )

    return {
        "session_id": sess.id,
        "participant_code": sess.participant.participant_code,
        "gender_declaration": sess.participant.gender_declaration,
        "age_group": sess.participant.age_group,
        "screen_width": sess.screen_width,
        "screen_height": sess.screen_height,
        "device_type": sess.device_type,
        "browser_info": sess.browser_info,
        "calibration_score": sess.calibration_score,
        "calibration_quality": sess.calibration_quality,
        "status": sess.status,
        "quality_status": sess.quality_status,
        "quality_notes": sess.quality_notes,
        "created_at": sess.created_at,
        "completed_at": sess.completed_at,
        "trials": trials_out,
        "quality_events": [
            {
                "id": qe.id,
                "event_type": qe.event_type,
                "timestamp_ms": qe.timestamp_ms,
                "details": qe.details,
                "created_at": qe.created_at,
            }
            for qe in sess.quality_events
        ],
        "audit_logs": [
            {
                "id": log.id,
                "admin_username": log.admin_username,
                "old_status": log.old_status,
                "new_status": log.new_status,
                "notes": log.notes,
                "changed_at": log.changed_at,
            }
            for log in audit_logs
        ],
    }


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
    old_status = sess.quality_status
    sess.quality_status = data.quality_status
    if data.quality_notes is not None:
        sess.quality_notes = data.quality_notes
    db.add(
        QualityAuditLog(
            session_id=sess.id,
            admin_username=admin.username,
            old_status=old_status,
            new_status=data.quality_status,
            notes=data.quality_notes,
        )
    )
    db.commit()
    return {"message": "Kalite durumu güncellendi ve değişiklik geçmişine kaydedildi."}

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


@router.delete("/sessions")
def delete_all_sessions(
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    """Deletes all participant sessions and associated tracking/survey data, keeping videos and admin accounts."""
    session_count = db.query(DbSession).count()
    for model in (
        QualityAuditLog,
        GazeSample,
        Fixation,
        Saccade,
        SurveyResponse,
        QualityEvent,
        DerivedFeature,
        Trial,
        DbSession,
        Participant,
    ):
        db.query(model).delete(synchronize_session=False)
    db.commit()
    return {
        "deleted_sessions": session_count,
        "message": f"Tüm katılımcı ve oturum verileri ({session_count} oturum) kalıcı olarak silindi.",
    }

# --- Video CRUD ---
@router.get("/videos", response_model=List[VideoResponse])
def get_videos(db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    return db.query(Video).order_by(Video.order_index).all()

@router.get("/video-files")
def get_video_files(admin = Depends(get_current_admin)):
    """Lists only locally added, supported advertisement video files with detected durations."""
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    return [
        {
            "filename": file.name,
            "size_bytes": file.stat().st_size,
            "duration_seconds": get_video_duration_seconds(file),
        }
        for file in sorted(VIDEO_DIR.iterdir(), key=lambda p: p.name.lower())
        if file.is_file() and file.suffix.lower() in ALLOWED_VIDEO_EXTENSIONS
    ]

@router.post("/videos", response_model=VideoResponse)
def create_video(data: VideoCreate, db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    safe_filename = Path(data.filename).name
    if safe_filename != data.filename:
        raise HTTPException(status_code=400, detail="Yalnızca video dosya adı girilebilir.")
    if Path(safe_filename).suffix.lower() not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Desteklenen video türleri: MP4, WebM ve MOV.")
    if not (VIDEO_DIR / safe_filename).is_file():
        raise HTTPException(status_code=400, detail="Seçilen video data/videos klasöründe bulunamadı.")
    if not 5 <= data.duration_seconds <= 120:
        raise HTTPException(status_code=400, detail="Deney videoları 5-120 saniye arasında olmalıdır.")
    if db.query(Video).filter(Video.filename == safe_filename).first():
        raise HTTPException(status_code=409, detail="Bu video zaten deney listesine eklenmiş.")

    v = Video(**data.dict(), filename=safe_filename)
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


@router.patch("/videos/{video_id}", response_model=VideoResponse)
def update_video(
    video_id: str,
    data: VideoUpdate,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video bulunamadı.")
    if data.title is not None:
        video.title = data.title.strip()
    if data.sector is not None:
        video.sector = data.sector.strip()
    if data.duration_seconds is not None:
        if not 5 <= data.duration_seconds <= 120:
            raise HTTPException(status_code=400, detail="Deney videoları 5-120 saniye arasında olmalıdır.")
        video.duration_seconds = data.duration_seconds
    if data.is_active is not None:
        video.is_active = data.is_active
    if data.order_index is not None:
        video.order_index = data.order_index
    db.commit()
    db.refresh(video)
    return video


@router.delete("/videos/{video_id}")
def delete_video(
    video_id: str,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    video = db.query(Video).filter(Video.id == video_id).first()
    if not video:
        raise HTTPException(status_code=404, detail="Video bulunamadı.")
    has_trials = db.query(Trial).filter(Trial.video_id == video.id).first() is not None
    if has_trials:
        video.is_active = False
        db.commit()
        return {"message": "Bu videoya ait deney kayıtları olduğu için video silinmedi, pasif duruma alındı."}
    db.delete(video)
    db.commit()
    return {"message": "Video deney listesinden kaldırıldı."}


@router.post("/videos/sync")
def sync_videos_endpoint(db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    """Syncs video files from data/videos into the database and returns the updated list."""
    result = sync_data_videos(db)
    videos = db.query(Video).filter(Video.is_active == True).order_by(Video.order_index).all()
    return {
        **result,
        "message": (
            f"Klasör eşitlendi: {result['added']} yeni, {result['updated']} güncellendi, "
            f"{result['deactivated']} kaldırıldı. Toplam aktif video: {result['total_active']}."
        ),
        "videos": [
            {
                "id": v.id,
                "title": v.title,
                "sector": v.sector,
                "filename": v.filename,
                "duration_seconds": v.duration_seconds,
                "is_active": v.is_active,
                "order_index": v.order_index,
            }
            for v in videos
        ],
    }


@router.post("/videos/upload")
def upload_video_file(file: UploadFile = File(...), admin = Depends(get_current_admin)):
    """Uploads an MP4/WebM/MOV video file into data/videos."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Dosya adı geçersiz.")
    safe_filename = Path(file.filename).name
    if Path(safe_filename).suffix.lower() not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Desteklenen video türleri: MP4, WebM ve MOV.")

    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    target_path = VIDEO_DIR / safe_filename
    with target_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {
        "filename": safe_filename,
        "size_bytes": target_path.stat().st_size,
        "duration_seconds": get_video_duration_seconds(target_path),
    }

# --- System Settings ---
@router.get("/settings")
def get_admin_settings(db: Session = Depends(get_db), admin = Depends(get_current_admin)):
    rows = {s.key: s.value for s in db.query(SystemSetting).all()}
    return {
        "consent_text": rows.get("consent_text", DEFAULT_CONSENT_TEXT),
        "researcher_contact": rows.get("researcher_contact", DEFAULT_RESEARCHER_CONTACT),
        "min_calibration_score": float(rows.get("min_calibration_score", "60")),
        "min_valid_sample_ratio": float(rows.get("min_valid_sample_ratio", "0.70")),
        "allow_mobile_devices": rows.get("allow_mobile_devices", "true").lower() == "true",
    }


@router.put("/settings")
def update_admin_settings(
    payload: SystemSettingsPayload,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    updates = {}
    if payload.consent_text is not None:
        updates["consent_text"] = payload.consent_text
    if payload.researcher_contact is not None:
        updates["researcher_contact"] = payload.researcher_contact
    if payload.min_calibration_score is not None:
        updates["min_calibration_score"] = str(max(0.0, min(100.0, payload.min_calibration_score)))
    if payload.min_valid_sample_ratio is not None:
        updates["min_valid_sample_ratio"] = str(max(0.0, min(1.0, payload.min_valid_sample_ratio)))
    if payload.allow_mobile_devices is not None:
        updates["allow_mobile_devices"] = "true" if payload.allow_mobile_devices else "false"

    for k, v in updates.items():
        setting = db.query(SystemSetting).filter(SystemSetting.key == k).first()
        if setting:
            setting.value = v
        else:
            db.add(SystemSetting(key=k, value=v))
    db.commit()
    return {"message": "Deney ve sistem ayarları güncellendi."}


# --- Heatmap & Gaze Aggregation ---
@router.get("/heatmap-data")
def get_heatmap_data(
    video_id: str,
    gender: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
    admin = Depends(get_current_admin)
):
    start_dt, end_dt = _parse_date_bounds(date_from, date_to)

    trial_query = (
        db.query(Trial)
        .join(DbSession, Trial.session_id == DbSession.id)
        .join(Participant, DbSession.participant_id == Participant.id)
        .filter(Trial.video_id == video_id)
    )
    if gender:
        trial_query = trial_query.filter(Participant.gender_declaration == gender)
    if start_dt:
        trial_query = trial_query.filter(DbSession.created_at >= start_dt)
    if end_dt:
        trial_query = trial_query.filter(DbSession.created_at < end_dt)

    matched_trials = trial_query.all()
    matched_trial_ids = [t.id for t in matched_trials]
    participant_ids = {t.session.participant_id for t in matched_trials if t.session}
    participant_count = len(participant_ids)

    samples = []
    if matched_trial_ids:
        samples = (
            db.query(GazeSample)
            .filter(GazeSample.trial_id.in_(matched_trial_ids))
            .filter(GazeSample.face_detected == True)
            .filter(GazeSample.gaze_confidence >= 0.5)
            .all()
        )
    points = [
        {
            "x": round(float(s.gaze_x_normalized), 4),
            "y": round(float(s.gaze_y_normalized), 4),
            "video_timestamp_ms": float(s.video_timestamp_ms) if s.video_timestamp_ms is not None else 0.0,
            "pupil_index": round(float(s.relative_pupil_index), 3) if s.relative_pupil_index is not None else None,
        }
        for s in samples
        if s.gaze_x_normalized is not None and s.gaze_y_normalized is not None
    ]

    # Metrics summary
    total_samples = len(points)
    pupil_vals = [p["pupil_index"] for p in points if p["pupil_index"] is not None]
    avg_pupil = round(sum(pupil_vals) / len(pupil_vals), 3) if pupil_vals else None

    # Saniye saniye en yoğun odak noktaları (grid tabanlı tepe noktası + ağırlıklı merkez)
    by_second = {}
    for p in points:
        sec = max(0, int(p["video_timestamp_ms"] // 1000))
        by_second.setdefault(sec, []).append(p)

    second_by_second_focus = []
    for sec in sorted(by_second.keys()):
        sec_pts = by_second[sec]
        # 12x8 grid içinde en yoğun hücreyi bul
        bins = {}
        for pt in sec_pts:
            bx = min(11, max(0, int(pt["x"] * 12)))
            by = min(7, max(0, int(pt["y"] * 8)))
            bins.setdefault((bx, by), []).append(pt)
        peak_cell, peak_pts = max(bins.items(), key=lambda item: len(item[1]))
        # Tepe hücre ve hemen komşularındaki noktaların ağırlıklı ortalaması
        px_cell, py_cell = peak_cell
        cluster_pts = [
            pt for pt in sec_pts
            if abs(min(11, max(0, int(pt["x"] * 12))) - px_cell) <= 1
            and abs(min(7, max(0, int(pt["y"] * 8))) - py_cell) <= 1
        ]
        focus_x = sum(pt["x"] for pt in cluster_pts) / len(cluster_pts)
        focus_y = sum(pt["y"] for pt in cluster_pts) / len(cluster_pts)
        concentration = round((len(cluster_pts) / len(sec_pts)) * 100)
        second_by_second_focus.append({
            "second": sec,
            "focus_x": round(focus_x, 4),
            "focus_y": round(focus_y, 4),
            "sample_count": len(sec_pts),
            "concentration_pct": concentration,
        })

    # Özet istatistikler (DerivedFeature üzerinden)
    derived_list = [t.derived_features for t in matched_trials if t.derived_features is not None]
    avg_valid_ratio = (
        round(sum(t.valid_samples_ratio for t in matched_trials) / len(matched_trials), 3)
        if matched_trials else 0.0
    )
    total_fixations_count = sum(df.total_fixations_count for df in derived_list)
    avg_fixation_duration_ms = (
        round(sum(df.avg_fixation_duration_ms for df in derived_list) / len(derived_list), 1)
        if derived_list else 0.0
    )
    total_blink_count = sum(df.blink_count for df in derived_list)

    return {
        "video_id": video_id,
        "gender_filter": gender or "all",
        "participant_count": participant_count,
        "insufficient_sample": participant_count < 3,
        "sample_count": total_samples,
        "valid_sample_ratio": avg_valid_ratio,
        "total_fixations_count": total_fixations_count,
        "avg_fixation_duration_ms": avg_fixation_duration_ms,
        "total_blink_count": total_blink_count,
        "average_pupil_index": avg_pupil,
        "points": points,
        "second_by_second_focus": second_by_second_focus,
    }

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

    elif report_type == "trial_level_features":
        writer.writerow([
            "feature_id", "trial_id", "session_id", "participant_code", "video_id", "video_title", "sector",
            "valid_sample_ratio", "total_fixations_count", "avg_fixation_duration_ms",
            "median_fixation_duration_ms", "total_fixation_duration_ms", "total_saccades_count",
            "avg_saccade_velocity", "avg_relative_pupil_index", "pupil_variability",
            "blink_count", "blinks_per_minute", "screen_center_ratio", "gaze_entropy",
            "video_completion_rate", "quality_events_count", "created_at"
        ])
        for df in db.query(DerivedFeature).join(Trial).all():
            t = df.trial
            s = t.session
            v = t.video
            writer.writerow([
                df.id, df.trial_id, s.id, s.participant.participant_code, v.id, v.title, v.sector,
                df.valid_sample_ratio, df.total_fixations_count, df.avg_fixation_duration_ms,
                df.median_fixation_duration_ms, df.total_fixation_duration_ms, df.total_saccades_count,
                df.avg_saccade_velocity, df.avg_relative_pupil_index, df.pupil_variability,
                df.blink_count, df.blinks_per_minute, df.screen_center_ratio, df.gaze_entropy,
                df.video_completion_rate, df.quality_events_count, df.created_at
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

    elif report_type == "fixations":
        writer.writerow([
            "fixation_id", "trial_id", "session_id", "participant_code", "video_id",
            "start_time_ms", "end_time_ms", "duration_ms", "center_x_px", "center_y_px",
            "center_x_normalized", "center_y_normalized", "dispersion"
        ])
        for fix in db.query(Fixation).join(Trial).all():
            t = fix.trial
            s = t.session
            writer.writerow([
                fix.id, fix.trial_id, s.id, s.participant.participant_code, t.video_id,
                fix.start_time_ms, fix.end_time_ms, fix.duration_ms, fix.x_px, fix.y_px,
                fix.x_normalized, fix.y_normalized, fix.dispersion
            ])

    elif report_type == "saccades":
        writer.writerow([
            "saccade_id", "trial_id", "session_id", "participant_code", "video_id",
            "start_time_ms", "end_time_ms", "duration_ms", "start_x", "start_y", "end_x", "end_y",
            "distance_px", "distance_normalized", "estimated_velocity"
        ])
        for sac in db.query(Saccade).join(Trial).all():
            t = sac.trial
            s = t.session
            writer.writerow([
                sac.id, sac.trial_id, s.id, s.participant.participant_code, t.video_id,
                sac.start_time_ms, sac.end_time_ms, sac.duration_ms, sac.start_x_px, sac.start_y_px,
                sac.end_x_px, sac.end_y_px, sac.distance_px, sac.distance_normalized, sac.estimated_velocity
            ])

    elif report_type == "gaze_samples":
        writer.writerow([
            "sample_id", "trial_id", "timestamp_ms", "video_timestamp_ms",
            "gaze_x_px", "gaze_y_px", "gaze_x_normalized", "gaze_y_normalized",
            "gaze_confidence", "face_detected", "blink_event", "relative_pupil_index"
        ])
        for gs in db.query(GazeSample).all():
            writer.writerow([
                gs.id, gs.trial_id, gs.timestamp_ms, gs.video_timestamp_ms,
                gs.gaze_x_px, gs.gaze_y_px, gs.gaze_x_normalized, gs.gaze_y_normalized,
                gs.gaze_confidence, gs.face_detected, gs.blink_event, gs.relative_pupil_index
            ])

    elif report_type == "data_dictionary":
        writer.writerow(["file_name", "column_name", "type", "description"])
        dictionary_rows = [
            ("participant_sessions.csv", "session_id", "UUID", "Oturum benzersiz kimliği"),
            ("participant_sessions.csv", "participant_code", "string", "Anonim katılımcı kodu (P-XXXXX)"),
            ("participant_sessions.csv", "gender_declaration", "string", "Cinsiyet beyanı"),
            ("participant_sessions.csv", "calibration_score", "float", "9-nokta kalibrasyon doğruluk yüzdesi"),
            ("trial_level_features.csv", "avg_fixation_duration_ms", "float", "Ortalama fiksasyon süresi"),
            ("trial_level_features.csv", "gaze_entropy", "float", "Bakış dağılım entropisi"),
            ("gaze_samples.csv", "gaze_x_normalized", "float", "Ekran genişliğine normalize X koordinatı (0-1)"),
            ("gaze_samples.csv", "gaze_y_normalized", "float", "Ekran yüksekliğine normalize Y koordinatı (0-1)"),
            ("survey_responses.csv", "attention_rating", "integer", "5'li Likert dikkat derecesi (1-5)"),
            ("survey_responses.csv", "liking_rating", "integer", "5'li Likert beğeni derecesi (1-5)"),
            ("quality_report.csv", "event_type", "string", "Kalite bozulma türü (face_lost, tab_hidden vb.)"),
        ]
        for row in dictionary_rows:
            writer.writerow(row)
    else:
        raise HTTPException(status_code=400, detail=f"Bilinmeyen rapor türü: {report_type}")

    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={report_type}.csv"}
    )
