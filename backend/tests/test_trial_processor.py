import pytest
import uuid
from backend.database import SessionLocal
from backend.models import Participant, Session as DBSession, Video, Trial, GazeSample, QualityEvent, Fixation, Saccade, DerivedFeature
from backend.algorithms.trial_processor import process_trial_metrics, calculate_gaze_entropy

def test_calculate_gaze_entropy():
    # Empty
    assert calculate_gaze_entropy([]) == 0.0
    
    # Concentrated at one point
    samples = [{"gaze_x_normalized": 0.5, "gaze_y_normalized": 0.5, "gaze_confidence": 0.9} for _ in range(20)]
    ent = calculate_gaze_entropy(samples)
    assert ent == 0.0 # All in 1 bin -> -1 * log2(1) = 0.0

    # Dispersed across bins
    samples_diff = [
        {"gaze_x_normalized": i / 10.0, "gaze_y_normalized": i / 10.0, "gaze_confidence": 0.9}
        for i in range(10)
    ]
    ent_diff = calculate_gaze_entropy(samples_diff)
    assert ent_diff > 0.0

def test_process_trial_metrics_with_valid_and_invalid_data():
    db = SessionLocal()
    p = None
    try:
        # Create participant with unique code
        code = f"P-TEST-{uuid.uuid4().hex[:6]}"
        p = Participant(participant_code=code, gender_declaration="kadin", age_group="25-30")
        db.add(p)
        db.flush()

        s = DBSession(
            participant_id=p.id,
            consent_given=True,
            calibration_score=85.0,
            calibration_quality="iyi",
            screen_width=1920,
            screen_height=1080
        )
        db.add(s)
        db.flush()

        v = db.query(Video).first()
        if not v:
            v = Video(title="Test Video", sector="teknoloji", filename="test.mp4", duration_seconds=15)
            db.add(v)
            db.flush()

        # 1. Valid Trial with steady fixations
        trial_valid = Trial(session_id=s.id, video_id=v.id, presentation_order=1)
        db.add(trial_valid)
        db.flush()

        # Add samples: 10 samples at (500, 500) over 250ms, then 10 samples at (1000, 500) over 250ms
        for t in range(0, 250, 25):
            db.add(GazeSample(
                trial_id=trial_valid.id,
                timestamp_ms=float(t),
                video_timestamp_ms=float(t),
                gaze_x_px=500.0 + (t % 4),
                gaze_y_px=500.0 + (t % 3),
                gaze_x_normalized=500.0 / 1920,
                gaze_y_normalized=500.0 / 1080,
                gaze_confidence=0.9,
                face_detected=True,
                relative_pupil_index=1.05
            ))
        for t in range(300, 550, 25):
            db.add(GazeSample(
                trial_id=trial_valid.id,
                timestamp_ms=float(t),
                video_timestamp_ms=float(t),
                gaze_x_px=1000.0 + (t % 4),
                gaze_y_px=500.0 + (t % 3),
                gaze_x_normalized=1000.0 / 1920,
                gaze_y_normalized=500.0 / 1080,
                gaze_confidence=0.9,
                face_detected=True,
                relative_pupil_index=1.06
            ))
        db.commit()

        derived = process_trial_metrics(trial_valid.id, db)
        assert derived is not None
        assert trial_valid.is_valid is True
        assert trial_valid.exclusion_reason is None
        assert trial_valid.valid_samples_ratio == 1.0
        assert derived.total_fixations_count >= 2
        assert derived.total_saccades_count >= 1
        assert derived.avg_relative_pupil_index is not None

        # 2. Invalid Trial (low valid sample ratio < 70%)
        trial_invalid = Trial(session_id=s.id, video_id=v.id, presentation_order=2)
        db.add(trial_invalid)
        db.flush()

        # 10 samples: 2 valid, 8 low confidence
        for t in range(10):
            db.add(GazeSample(
                trial_id=trial_invalid.id,
                timestamp_ms=float(t * 100),
                video_timestamp_ms=float(t * 100),
                gaze_x_px=500.0,
                gaze_y_px=500.0,
                gaze_x_normalized=0.3,
                gaze_y_normalized=0.4,
                gaze_confidence=0.9 if t < 2 else 0.2, # 20% valid
                face_detected=True
            ))
        # Add 3 face_lost quality events
        for i in range(3):
            db.add(QualityEvent(session_id=s.id, trial_id=trial_invalid.id, event_type="face_lost", timestamp_ms=float(i * 100)))
        db.commit()

        derived_inv = process_trial_metrics(trial_invalid.id, db)
        assert derived_inv is not None
        assert trial_invalid.is_valid is False
        assert trial_invalid.exclusion_reason is not None
        assert "Yetersiz geçerli örnek oranı" in trial_invalid.exclusion_reason
        assert "Yüksek odak kaybı/yüz kaybı olayı sayısı" in trial_invalid.exclusion_reason

        # 3. Empty trial test
        trial_empty = Trial(session_id=s.id, video_id=v.id, presentation_order=3)
        db.add(trial_empty)
        db.commit()

        derived_empty = process_trial_metrics(trial_empty.id, db)
        assert derived_empty is not None
        assert trial_empty.is_valid is False
        assert "Hiç bakış verisi kaydedilmedi" in trial_empty.exclusion_reason
        assert derived_empty.total_fixations_count == 0

    finally:
        db.close()
