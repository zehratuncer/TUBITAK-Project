import numpy as np
from typing import List, Dict, Any

def detect_fixations_idt(
    samples: List[Dict[str, Any]],
    screen_width: int = 1920,
    screen_height: int = 1080,
    min_duration_ms: float = 100.0,
    dispersion_threshold_px: float = 65.0
) -> List[Dict[str, Any]]:
    """
    Python tarafında I-DT (Identification by Dispersion-Threshold) fiksasyon tespiti.
    Analiz betikleri ve backend öznitelik türetme süreçleri için.
    """
    fixations = []
    valid = [s for s in samples if s.get("gaze_confidence", 1.0) >= 0.5]
    if not valid:
        return fixations

    i = 0
    while i < len(valid):
        j = i
        while j < len(valid) and (valid[j]["timestamp_ms"] - valid[i]["timestamp_ms"]) < min_duration_ms:
            j += 1

        if j >= len(valid):
            break

        window = valid[i:j+1]
        xs = [p["gaze_x_px"] for p in window]
        ys = [p["gaze_y_px"] for p in window]
        disp = (max(xs) - min(xs)) + (max(ys) - min(ys))

        if disp <= dispersion_threshold_px:
            while j + 1 < len(valid):
                next_p = valid[j + 1]
                new_xs = xs + [next_p["gaze_x_px"]]
                new_ys = ys + [next_p["gaze_y_px"]]
                new_disp = (max(new_xs) - min(new_xs)) + (max(new_ys) - min(new_ys))
                if new_disp <= dispersion_threshold_px:
                    xs = new_xs
                    ys = new_ys
                    disp = new_disp
                    j += 1
                else:
                    break

            start_t = valid[i]["timestamp_ms"]
            end_t = valid[j]["timestamp_ms"]
            avg_x = float(np.mean(xs))
            avg_y = float(np.mean(ys))

            fixations.append({
                "start_time_ms": round(start_t, 1),
                "end_time_ms": round(end_t, 1),
                "duration_ms": round(end_t - start_t, 1),
                "x_px": round(avg_x, 1),
                "y_px": round(avg_y, 1),
                "x_normalized": round(avg_x / screen_width, 4),
                "y_normalized": round(avg_y / screen_height, 4),
                "dispersion": round(disp, 1)
            })
            i = j + 1
        else:
            i += 1

    return fixations

def calculate_saccades(
    fixations: List[Dict[str, Any]],
    screen_width: int = 1920,
    screen_height: int = 1080
) -> List[Dict[str, Any]]:
    """
    Ardışık fiksasyonlardan sakkad üretir.
    """
    saccades = []
    if len(fixations) < 2:
        return saccades

    diag = np.hypot(screen_width, screen_height)
    for k in range(len(fixations) - 1):
        f1 = fixations[k]
        f2 = fixations[k + 1]

        start_t = f1["end_time_ms"]
        end_t = f2["start_time_ms"]
        duration = max(10.0, end_t - start_t)

        dist_px = float(np.hypot(f2["x_px"] - f1["x_px"], f2["y_px"] - f1["y_px"]))
        dist_norm = float(dist_px / diag)
        vel = float(dist_px / (duration / 1000.0))

        saccades.append({
            "start_time_ms": round(start_t, 1),
            "end_time_ms": round(end_t, 1),
            "duration_ms": round(duration, 1),
            "start_x_px": f1["x_px"],
            "start_y_px": f1["y_px"],
            "end_x_px": f2["x_px"],
            "end_y_px": f2["y_px"],
            "distance_px": round(dist_px, 1),
            "distance_normalized": round(dist_norm, 4),
            "estimated_velocity": round(vel, 1)
        })

    return saccades
