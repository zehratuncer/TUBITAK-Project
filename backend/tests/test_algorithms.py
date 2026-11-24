import pytest
from backend.algorithms.gaze_metrics import detect_fixations_idt, calculate_saccades

def test_idt_fixation_detection():
    # 200 ms boyunca sabit bir noktada (100, 100) duran örnekler (fiksasyon beklenir)
    samples = []
    for t in range(0, 250, 25): # 0, 25, 50, 75, 100, 125, 150, 175, 200, 225
        samples.append({
            "timestamp_ms": float(t),
            "gaze_x_px": 100.0 + (t % 5), # küçük titremeler
            "gaze_y_px": 100.0 + (t % 3),
            "gaze_confidence": 0.95
        })

    fixations = detect_fixations_idt(samples, min_duration_ms=100.0, dispersion_threshold_px=50.0)
    assert len(fixations) >= 1
    f = fixations[0]
    assert f["duration_ms"] >= 100.0
    assert 95 <= f["x_px"] <= 110
    assert 95 <= f["y_px"] <= 110

def test_saccade_calculation():
    # İki ayrı fiksasyon
    fixations = [
        {"start_time_ms": 0, "end_time_ms": 150, "duration_ms": 150, "x_px": 200, "y_px": 200},
        {"start_time_ms": 200, "end_time_ms": 350, "duration_ms": 150, "x_px": 800, "y_px": 200}
    ]

    saccades = calculate_saccades(fixations)
    assert len(saccades) == 1
    s = saccades[0]
    assert s["start_time_ms"] == 150
    assert s["end_time_ms"] == 200
    assert s["duration_ms"] == 50
    assert s["distance_px"] == 600.0
    assert s["estimated_velocity"] == 12000.0 # 600px / 0.05s
