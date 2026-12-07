import pytest
import os
import io
import zipfile
import numpy as np
import pandas as pd
from backend.algorithms.gaze_metrics import detect_fixations_idt, calculate_saccades
from analysis.data_cleaner import clean_and_filter_data

def test_idt_fixation_detection_boundary_conditions():
    """
    Test I-DT algorithm with empty list, low confidence samples, and varying dispersion thresholds.
    """
    # 1. Empty samples
    assert detect_fixations_idt([]) == []

    # 2. Low confidence samples (should be ignored)
    low_conf_samples = [
        {"timestamp_ms": float(t), "gaze_x_px": 500, "gaze_y_px": 500, "gaze_confidence": 0.3}
        for t in range(0, 300, 25)
    ]
    assert detect_fixations_idt(low_conf_samples) == []

    # 3. Dispersed movement (no fixation, scanning/saccade across screen)
    dispersed_samples = [
        {"timestamp_ms": float(t), "gaze_x_px": 100.0 + t * 4, "gaze_y_px": 100.0 + t * 4, "gaze_confidence": 0.9}
        for t in range(0, 300, 25)
    ]
    fixations = detect_fixations_idt(dispersed_samples, min_duration_ms=100.0, dispersion_threshold_px=40.0)
    assert len(fixations) == 0

def test_saccade_calculation_and_velocity():
    """
    Verify saccade metrics: distance, duration, velocity, normalized distance.
    """
    # 0 or 1 fixation -> 0 saccades
    assert calculate_saccades([]) == []
    assert calculate_saccades([{"start_time_ms": 0, "end_time_ms": 100, "x_px": 100, "y_px": 100}]) == []

    # 2 fixations with known delta
    fixations = [
        {"start_time_ms": 100, "end_time_ms": 250, "duration_ms": 150, "x_px": 300, "y_px": 400},
        {"start_time_ms": 300, "end_time_ms": 450, "duration_ms": 150, "x_px": 600, "y_px": 800} # delta: 300, 400 -> dist 500
    ]
    saccades = calculate_saccades(fixations, screen_width=1920, screen_height=1080)
    assert len(saccades) == 1
    s = saccades[0]
    assert s["start_time_ms"] == 250
    assert s["end_time_ms"] == 300
    assert s["duration_ms"] == 50 # 300 - 250
    assert s["distance_px"] == 500.0
    # Velocity: 500 px / (50 / 1000 s) = 10,000 px/s
    assert s["estimated_velocity"] == 10000.0
    assert s["distance_normalized"] > 0

def test_data_quality_rules_and_auditing():
    """
    Validates exclusion rules:
    - Calibration score < 60%
    - Valid sample ratio < 70%
    - Admin marked invalid
    """
    mock_df = pd.DataFrame([
        {
            "session_id": "s1", "trial_id": "t1", "calibration_score": 85.0,
            "valid_sample_ratio": 0.85, "session_quality_status": "veri_gecerli", "trial_is_valid": True
        },
        {
            "session_id": "s2", "trial_id": "t2", "calibration_score": 55.0, # Fail calib (<60%)
            "valid_sample_ratio": 0.85, "session_quality_status": "veri_gecerli", "trial_is_valid": True
        },
        {
            "session_id": "s3", "trial_id": "t3", "calibration_score": 90.0,
            "valid_sample_ratio": 0.60, # Fail sample ratio (<70%)
            "session_quality_status": "veri_gecerli", "trial_is_valid": True
        },
        {
            "session_id": "s4", "trial_id": "t4", "calibration_score": 95.0,
            "valid_sample_ratio": 0.90,
            "session_quality_status": "gecersiz", # Fail manual admin status
            "trial_is_valid": True
        }
    ])

    clean_df, audit = clean_and_filter_data(mock_df)
    assert audit["total_records"] == 4
    assert audit["excluded_calibration"] == 1
    assert audit["excluded_valid_samples"] == 1
    assert audit["excluded_manual_invalid"] == 1
    assert audit["retained_records"] == 1
    assert len(clean_df) == 1
    assert clean_df.iloc[0]["trial_id"] == "t1"
