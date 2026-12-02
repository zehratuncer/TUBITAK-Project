from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
)
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from backend.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    must_change_password = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Participant(Base):
    __tablename__ = "participants"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    participant_code = Column(String(50), unique=True, index=True, nullable=False) # e.g. P-83921
    gender_declaration = Column(String(30), nullable=False) # kadin, erkek, belirtmek_istemiyorum, diger
    age_group = Column(String(20), nullable=False) # 18-20, 21-24, 25-30, 31-45
    created_at = Column(DateTime, default=datetime.utcnow)

    sessions = relationship("Session", back_populates="participant", cascade="all, delete-orphan")

class Session(Base):
    __tablename__ = "sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    participant_id = Column(String(36), ForeignKey("participants.id"), nullable=False)
    consent_given = Column(Boolean, default=False, nullable=False)
    consent_timestamp = Column(DateTime, default=datetime.utcnow)
    screen_width = Column(Integer, nullable=True)
    screen_height = Column(Integer, nullable=True)
    device_type = Column(String(50), nullable=True) # desktop, laptop, mobile
    browser_info = Column(String(255), nullable=True)
    calibration_score = Column(Float, nullable=True) # % (0-100)
    calibration_quality = Column(String(20), default="yetersiz") # iyi, orta, yetersiz
    status = Column(String(30), default="in_progress") # in_progress, completed, abandoned
    quality_status = Column(String(30), default="veri_gecerli") # veri_gecerli, inceleme_gerekli, gecersiz
    quality_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    participant = relationship("Participant", back_populates="sessions")
    trials = relationship("Trial", back_populates="session", cascade="all, delete-orphan")
    quality_events = relationship("QualityEvent", back_populates="session", cascade="all, delete-orphan")

class Video(Base):
    __tablename__ = "videos"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    title = Column(String(100), nullable=False)
    sector = Column(String(50), nullable=False) # kozmetik, teknoloji, gida-icecek, diger
    filename = Column(String(255), nullable=False)
    duration_seconds = Column(Float, nullable=False)
    is_active = Column(Boolean, default=True)
    order_index = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    trials = relationship("Trial", back_populates="video")

class Trial(Base):
    __tablename__ = "trials"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    session_id = Column(String(36), ForeignKey("sessions.id"), nullable=False)
    video_id = Column(String(36), ForeignKey("videos.id"), nullable=False)
    presentation_order = Column(Integer, nullable=False) # 1 to 9
    valid_samples_ratio = Column(Float, default=0.0)
    is_valid = Column(Boolean, default=True)
    exclusion_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("Session", back_populates="trials")
    video = relationship("Video", back_populates="trials")
    gaze_samples = relationship("GazeSample", back_populates="trial", cascade="all, delete-orphan")
    fixations = relationship("Fixation", back_populates="trial", cascade="all, delete-orphan")
    saccades = relationship("Saccade", back_populates="trial", cascade="all, delete-orphan")
    survey_response = relationship("SurveyResponse", uselist=False, back_populates="trial", cascade="all, delete-orphan")
    derived_features = relationship("DerivedFeature", uselist=False, back_populates="trial", cascade="all, delete-orphan")

class GazeSample(Base):
    __tablename__ = "gaze_samples"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trial_id = Column(String(36), ForeignKey("trials.id"), index=True, nullable=False)
    timestamp_ms = Column(Float, nullable=False)
    video_timestamp_ms = Column(Float, nullable=False)
    gaze_x_px = Column(Float, nullable=False)
    gaze_y_px = Column(Float, nullable=False)
    gaze_x_normalized = Column(Float, nullable=False)
    gaze_y_normalized = Column(Float, nullable=False)
    gaze_confidence = Column(Float, nullable=False)
    face_detected = Column(Boolean, default=True)
    left_eye_open_prob = Column(Float, default=1.0)
    right_eye_open_prob = Column(Float, default=1.0)
    blink_event = Column(Boolean, default=False)
    relative_pupil_index = Column(Float, nullable=True)
    tab_visibility_state = Column(String(20), default="visible")

    trial = relationship("Trial", back_populates="gaze_samples")

class Fixation(Base):
    __tablename__ = "fixations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trial_id = Column(String(36), ForeignKey("trials.id"), index=True, nullable=False)
    start_time_ms = Column(Float, nullable=False)
    end_time_ms = Column(Float, nullable=False)
    duration_ms = Column(Float, nullable=False)
    x_px = Column(Float, nullable=False)
    y_px = Column(Float, nullable=False)
    x_normalized = Column(Float, nullable=False)
    y_normalized = Column(Float, nullable=False)
    dispersion = Column(Float, nullable=True)

    trial = relationship("Trial", back_populates="fixations")

class Saccade(Base):
    __tablename__ = "saccades"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trial_id = Column(String(36), ForeignKey("trials.id"), index=True, nullable=False)
    start_time_ms = Column(Float, nullable=False)
    end_time_ms = Column(Float, nullable=False)
    duration_ms = Column(Float, nullable=False)
    start_x_px = Column(Float, nullable=False)
    start_y_px = Column(Float, nullable=False)
    end_x_px = Column(Float, nullable=False)
    end_y_px = Column(Float, nullable=False)
    distance_px = Column(Float, nullable=False)
    distance_normalized = Column(Float, nullable=False)
    estimated_velocity = Column(Float, nullable=False) # px / s

    trial = relationship("Trial", back_populates="saccades")

class SurveyResponse(Base):
    __tablename__ = "survey_responses"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    trial_id = Column(String(36), ForeignKey("trials.id"), unique=True, nullable=False)
    attention_rating = Column(Integer, nullable=False) # 1 - 5
    liking_rating = Column(Integer, nullable=False)    # 1 - 5
    familiarity = Column(String(20), nullable=False)   # evet, hayir, emin_degilim
    technical_issues = Column(Boolean, default=False)  # evet / hayir
    attention_category = Column(String(20), nullable=False) # dusuk (1-2), orta (3), yuksek (4-5)
    created_at = Column(DateTime, default=datetime.utcnow)

    trial = relationship("Trial", back_populates="survey_response")

class QualityEvent(Base):
    __tablename__ = "quality_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(36), ForeignKey("sessions.id"), index=True, nullable=False)
    trial_id = Column(String(36), ForeignKey("trials.id"), nullable=True)
    event_type = Column(String(50), nullable=False) # tab_hidden, face_lost, multiple_faces, low_confidence
    timestamp_ms = Column(Float, nullable=False)
    details = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("Session", back_populates="quality_events")

class DerivedFeature(Base):
    __tablename__ = "derived_features"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    trial_id = Column(String(36), ForeignKey("trials.id"), unique=True, nullable=False)
    valid_sample_ratio = Column(Float, nullable=False)
    total_fixations_count = Column(Integer, nullable=False)
    avg_fixation_duration_ms = Column(Float, nullable=False)
    median_fixation_duration_ms = Column(Float, nullable=False)
    total_fixation_duration_ms = Column(Float, nullable=False)
    total_saccades_count = Column(Integer, nullable=False)
    avg_saccade_velocity = Column(Float, nullable=False)
    avg_relative_pupil_index = Column(Float, nullable=True)
    pupil_variability = Column(Float, nullable=True)
    blink_count = Column(Integer, default=0)
    blinks_per_minute = Column(Float, default=0.0)
    screen_center_ratio = Column(Float, default=0.0)
    gaze_entropy = Column(Float, default=0.0)
    video_completion_rate = Column(Float, default=1.0)
    quality_events_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    trial = relationship("Trial", back_populates="derived_features")


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String(100), primary_key=True)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class QualityAuditLog(Base):
    __tablename__ = "quality_audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(36), ForeignKey("sessions.id"), index=True, nullable=False)
    admin_username = Column(String(50), nullable=False)
    old_status = Column(String(30), nullable=True)
    new_status = Column(String(30), nullable=False)
    notes = Column(Text, nullable=True)
    changed_at = Column(DateTime, default=datetime.utcnow)
