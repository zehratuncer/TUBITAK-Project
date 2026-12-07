import pytest
import os
import pandas as pd
import numpy as np
from analysis.data_cleaner import clean_and_filter_data
from analysis.statistical_tests import (
    compute_cohens_d,
    run_descriptive_stats,
    run_normality_and_homogeneity,
    run_group_comparison_ttests,
    run_anova_tests,
    run_manova
)
from analysis.attention_classifier import prepare_ml_data, train_and_evaluate_models
from analysis.report_generator import generate_csv_reports, generate_html_report
from analysis.run_analysis import run_full_analysis

@pytest.fixture
def sample_eye_tracking_data():
    np.random.seed(42)
    rows = []
    participants = [f"P-{i:03d}" for i in range(1, 11)]
    genders = ["kadin", "erkek"]
    sectors = ["kozmetik", "teknoloji", "gida-icecek"]
    
    for p_idx, p_code in enumerate(participants):
        gender = genders[p_idx % 2]
        # Session calibration
        calib_score = 88.0 if p_idx != 9 else 55.0 # P-010 has failing calibration (<60%)
        
        for trial_num in range(1, 4):
            valid_ratio = 0.85 if not (p_idx == 8 and trial_num == 3) else 0.50 # failing valid sample
            
            # Simulated fixations and saccades
            base_fix_dur = 320.0 if gender == "kadin" else 280.0
            fix_dur = base_fix_dur + np.random.normal(0, 30)
            fix_count = int(np.random.normal(35, 5))
            
            # Likert attention: 1-5
            att_rating = np.random.choice([1, 2, 3, 4, 5], p=[0.2, 0.2, 0.2, 0.2, 0.2])
            
            rows.append({
                "participant_code": p_code,
                "gender_declaration": gender,
                "age_group": "21-24",
                "session_id": f"s-{p_code}",
                "calibration_score": calib_score,
                "calibration_quality": "iyi" if calib_score >= 60 else "yetersiz",
                "session_quality_status": "veri_gecerli",
                "device_type": "desktop",
                "browser_info": "Chrome",
                "trial_id": f"t-{p_code}-{trial_num}",
                "presentation_order": trial_num,
                "trial_valid_samples_ratio": valid_ratio,
                "trial_is_valid": True,
                "video_id": f"v-{trial_num}",
                "video_title": f"Reklam {trial_num}",
                "video_sector": sectors[trial_num - 1],
                "video_duration": 20.0,
                "attention_rating": att_rating,
                "liking_rating": 4,
                "familiarity": "hayir",
                "technical_issues": False,
                "valid_sample_ratio": valid_ratio,
                "total_fixations_count": fix_count,
                "avg_fixation_duration_ms": fix_dur,
                "median_fixation_duration_ms": fix_dur - 10,
                "total_fixation_duration_ms": fix_dur * fix_count,
                "total_saccades_count": fix_count - 1,
                "avg_saccade_velocity": 450.0 + np.random.normal(0, 40),
                "avg_relative_pupil_index": 1.05 + np.random.normal(0, 0.05),
                "pupil_variability": 0.08,
                "blink_count": 4,
                "blinks_per_minute": 12.0,
                "screen_center_ratio": 0.65,
                "gaze_entropy": 3.2,
                "video_completion_rate": 1.0,
                "quality_events_count": 0
            })
            
    return pd.DataFrame(rows)

def test_data_cleaning_and_filtering(sample_eye_tracking_data):
    df_filtered, audit = clean_and_filter_data(
        sample_eye_tracking_data,
        min_calibration_score=60.0,
        min_valid_sample_ratio=0.70
    )
    
    assert audit["total_records"] == 30
    assert audit["excluded_calibration"] == 3 # 3 trials from P-010
    assert audit["excluded_valid_samples"] == 1 # 1 trial from P-009
    assert audit["retained_records"] == 26
    assert len(df_filtered) == 26

def test_statistical_inference_functions(sample_eye_tracking_data):
    df_filtered, _ = clean_and_filter_data(sample_eye_tracking_data)
    
    # 1. Descriptives
    desc = run_descriptive_stats(df_filtered)
    assert len(desc) > 0
    assert any(d["metric"] == "avg_fixation_duration_ms" for d in desc)
    
    # 2. Cohen's d
    g1 = np.array([300, 310, 320, 330])
    g2 = np.array([250, 260, 270, 280])
    d = compute_cohens_d(g1, g2)
    assert d > 1.0 # Large positive effect
    
    # 3. Normality & Levene
    norm = run_normality_and_homogeneity(df_filtered)
    assert len(norm) > 0
    
    # 4. T-Tests
    ttests = run_group_comparison_ttests(df_filtered)
    assert len(ttests) > 0
    fix_test = next(t for t in ttests if t["metric"] == "avg_fixation_duration_ms")
    assert fix_test["status"] == "tamamlandi"
    assert "cohens_d" in fix_test

    # 5. ANOVA
    anova = run_anova_tests(df_filtered, dependent_var="avg_fixation_duration_ms")
    assert anova["status"] == "tamamlandi"
    assert len(anova["anova_table"]) > 0

    # 6. MANOVA
    manova = run_manova(df_filtered)
    assert manova["status"] == "tamamlandi"

def test_attention_classifier_group_kfold(sample_eye_tracking_data):
    df_filtered, _ = clean_and_filter_data(sample_eye_tracking_data)
    
    prepared = prepare_ml_data(df_filtered)
    assert prepared["n_samples"] == 26
    assert prepared["n_participants"] == 9 # 1 was excluded due to calibration
    assert len(prepared["groups"]) == 26
    
    ml_results = train_and_evaluate_models(prepared, n_splits=3)
    assert ml_results["status"] == "tamamlandi"
    assert "RandomForest" in ml_results["models"]
    assert "SVM" in ml_results["models"]
    
    rf = ml_results["models"]["RandomForest"]
    assert "accuracy" in rf
    assert "macro_f1" in rf
    assert "confusion_matrix" in rf
    assert "performance_assessment" in rf
    assert len(rf["feature_importances"]) > 0

def test_full_analysis_and_reporting(sample_eye_tracking_data, tmp_path):
    output_dir = str(tmp_path / "test_reports")
    res = run_full_analysis(df=sample_eye_tracking_data, output_dir=output_dir)
    
    assert res["status"] == "tamamlandi"
    assert "audit_log" in res
    assert "statistics" in res
    assert "machine_learning" in res
    assert "generated_reports" in res
    
    html_file = res["generated_reports"]["html"]
    csv_files = res["generated_reports"]["csv_files"]
    
    assert os.path.exists(html_file)
    assert os.path.exists(csv_files["descriptives"])
    assert os.path.exists(csv_files["ttests"])
    assert os.path.exists(csv_files["assumptions"])
    assert os.path.exists(csv_files["ml_evaluation"])
    
    with open(html_file, "r", encoding="utf-8") as f:
        html_text = f.read()
    assert "Webcam Eye-Tracking Bilimsel Analiz Raporu" in html_text
