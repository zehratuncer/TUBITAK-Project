from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# --- Auth Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str
    must_change_password: bool

class TokenData(BaseModel):
    username: Optional[str] = None

class AdminLogin(BaseModel):
    username: str
    password: str

class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str

# --- Participant & Session Schemas ---
class ParticipantCreate(BaseModel):
    gender_declaration: str = Field(..., description="kadin, erkek, belirtmek_istemiyorum, diger")
    age_group: str = Field(..., description="18-20, 21-24, 25-30, 31-45")

class ParticipantResponse(BaseModel):
    id: str
    participant_code: str
    gender_declaration: str
    age_group: str
    created_at: datetime

    class Config:
        from_attributes = True

class SessionCreate(BaseModel):
    participant_id: str
    consent_given: bool
    screen_width: int
    screen_height: int
    device_type: Optional[str] = "desktop"
    browser_info: Optional[str] = None

class SessionUpdateCalibration(BaseModel):
    calibration_score: float
    calibration_quality: str

class SessionStatusUpdate(BaseModel):
    quality_status: str
    quality_notes: Optional[str] = None

class SessionResponse(BaseModel):
    id: str
    participant_id: str
    consent_given: bool
    screen_width: Optional[int]
    screen_height: Optional[int]
    device_type: Optional[str]
    calibration_score: Optional[float]
    calibration_quality: Optional[str]
    status: str
    quality_status: str
    quality_notes: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True

# --- Video Schemas ---
class VideoBase(BaseModel):
    title: str
    sector: str
    filename: str
    duration_seconds: float
    is_active: bool = True
    order_index: int = 0

class VideoCreate(VideoBase):
    pass

class VideoUpdate(BaseModel):
    title: Optional[str] = None
    sector: Optional[str] = None
    duration_seconds: Optional[float] = None
    is_active: Optional[bool] = None
    order_index: Optional[int] = None

class SystemSettingsPayload(BaseModel):
    consent_text: Optional[str] = None
    researcher_contact: Optional[str] = None
    min_calibration_score: Optional[float] = None
    min_valid_sample_ratio: Optional[float] = None
    allow_mobile_devices: Optional[bool] = None

class VideoResponse(VideoBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True

# --- Trial Schemas ---
class TrialCreate(BaseModel):
    session_id: str
    video_id: str
    presentation_order: int

class TrialResponse(BaseModel):
    id: str
    session_id: str
    video_id: str
    presentation_order: int
    valid_samples_ratio: float
    is_valid: bool
    exclusion_reason: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# --- Gaze Data Ingestion Schemas ---
class GazeSampleItem(BaseModel):
    timestamp_ms: float
    video_timestamp_ms: float
    gaze_x_px: float
    gaze_y_px: float
    gaze_x_normalized: float
    gaze_y_normalized: float
    gaze_confidence: float
    face_detected: bool = True
    left_eye_open_prob: float = 1.0
    right_eye_open_prob: float = 1.0
    blink_event: bool = False
    relative_pupil_index: Optional[float] = None
    tab_visibility_state: str = "visible"

class GazeBatchPayload(BaseModel):
    trial_id: str
    samples: List[GazeSampleItem]

# --- Survey Response Schemas ---
class SurveyResponseCreate(BaseModel):
    trial_id: str
    attention_rating: int = Field(..., ge=1, le=5)
    liking_rating: int = Field(..., ge=1, le=5)
    familiarity: str = Field(..., description="evet, hayir, emin_degilim")
    technical_issues: bool = False

class SurveyResponseOut(SurveyResponseCreate):
    id: str
    attention_category: str
    created_at: datetime

    class Config:
        from_attributes = True

# --- Quality Event Schemas ---
class QualityEventCreate(BaseModel):
    session_id: str
    trial_id: Optional[str] = None
    event_type: str
    timestamp_ms: float
    details: Optional[str] = None
