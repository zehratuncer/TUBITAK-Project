import pytest
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["healthy"] is True

def test_participant_registration_and_session_flow():
    # 1. Register participant
    part_payload = {
        "gender_declaration": "kadin",
        "age_group": "21-24"
    }
    part_resp = client.post("/api/experiment/participant", json=part_payload)
    assert part_resp.status_code == 200
    participant = part_resp.json()
    assert "participant_code" in participant
    assert participant["gender_declaration"] == "kadin"
    part_id = participant["id"]

    # 2. Create session with consent
    sess_payload = {
        "participant_id": part_id,
        "consent_given": True,
        "screen_width": 1920,
        "screen_height": 1080,
        "device_type": "desktop",
        "browser_info": "Chrome Test"
    }
    sess_resp = client.post("/api/experiment/session", json=sess_payload)
    assert sess_resp.status_code == 200
    session = sess_resp.json()
    assert session["participant_id"] == part_id
    sess_id = session["id"]

    # 3. Update calibration
    calib_payload = {
        "calibration_score": 88.5,
        "calibration_quality": "iyi"
    }
    calib_resp = client.patch(f"/api/experiment/session/{sess_id}/calibration", json=calib_payload)
    assert calib_resp.status_code == 200
    assert calib_resp.json()["calibration_score"] == 88.5

    # 4. Fetch randomized active videos
    vid_resp = client.get(f"/api/experiment/videos/active?session_id={sess_id}")
    assert vid_resp.status_code == 200
    videos = vid_resp.json()
    assert len(videos) == 9
    first_trial_id = videos[0]["trial_id"]

    # 5. Ingest gaze batch
    gaze_payload = {
        "trial_id": first_trial_id,
        "samples": [
            {
                "timestamp_ms": 100.0,
                "video_timestamp_ms": 50.0,
                "gaze_x_px": 960.0,
                "gaze_y_px": 540.0,
                "gaze_x_normalized": 0.5,
                "gaze_y_normalized": 0.5,
                "gaze_confidence": 0.95,
                "face_detected": True,
                "left_eye_open_prob": 0.98,
                "right_eye_open_prob": 0.97,
                "blink_event": False,
                "relative_pupil_index": 1.02,
                "tab_visibility_state": "visible"
            }
        ]
    }
    gaze_resp = client.post("/api/experiment/gaze/batch", json=gaze_payload)
    assert gaze_resp.status_code == 200
    assert gaze_resp.json()["inserted_count"] == 1

    # 6. Submit survey response
    survey_payload = {
        "trial_id": first_trial_id,
        "attention_rating": 4,
        "liking_rating": 5,
        "familiarity": "hayir",
        "technical_issues": False
    }
    survey_resp = client.post("/api/experiment/survey", json=survey_payload)
    assert survey_resp.status_code == 200
    assert survey_resp.json()["attention_category"] == "yuksek"

    # 7. Complete session
    comp_resp = client.post(f"/api/experiment/session/{sess_id}/complete")
    assert comp_resp.status_code == 200
    assert comp_resp.json()["status"] == "completed"

    # 8. Verify derived features and fixations are computed for real trial
    from backend.database import SessionLocal
    from backend.models import Trial, DerivedFeature, Fixation
    db = SessionLocal()
    tr = db.query(Trial).filter(Trial.id == first_trial_id).first()
    assert tr is not None
    assert tr.derived_features is not None
    assert tr.valid_samples_ratio == 1.0 # 1 sample with 0.95 conf
    assert tr.is_valid is True
    db.close()

def test_admin_login_and_export():
    # Login with default credentials
    login_resp = client.post("/api/admin/login", json={"username": "admin", "password": "admin123"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    # Test change password
    change_resp = client.post(
        "/api/admin/change-password",
        headers={"Authorization": f"Bearer {token}"},
        json={"old_password": "admin123", "new_password": "newadminpassword123"}
    )
    assert change_resp.status_code == 200
    assert change_resp.json()["message"] == "Şifre başarıyla güncellendi."

    # Revert back to admin123 for consistency
    revert_resp = client.post(
        "/api/admin/change-password",
        headers={"Authorization": f"Bearer {token}"},
        json={"old_password": "newadminpassword123", "new_password": "admin123"}
    )
    assert revert_resp.status_code == 200
    token_data = login_resp.json()
    assert "access_token" in token_data
    token = token_data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # List sessions
    list_resp = client.get("/api/admin/sessions", headers=headers)
    assert list_resp.status_code == 200
    assert isinstance(list_resp.json(), list)

    # Export participant sessions CSV
    export_resp = client.get("/api/admin/export/participant_sessions", headers=headers)
    assert export_resp.status_code == 200
    assert "text/csv" in export_resp.headers["content-type"]
    assert "session_id,participant_code" in export_resp.text
