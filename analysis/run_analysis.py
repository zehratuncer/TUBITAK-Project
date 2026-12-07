"""
High-level Analysis Pipeline Runner.
Orchestrates:
1. Data extraction from SQLite
2. Auditable data cleaning and quality filtering
3. Statistical inference (descriptives, normality, Levene, t-tests, ANOVA, MANOVA)
4. ML attention classification (GroupKFold, GridSearchCV, Random Forest, SVM)
5. Export of HTML and CSV reports.

Can be run directly via CLI or invoked from FastAPI router.
"""

from typing import Dict, Any, Optional
import os
import argparse
import pandas as pd
from sqlalchemy.orm import Session
from backend.database import SessionLocal
from analysis.data_cleaner import load_dataset_from_db, clean_and_filter_data
from analysis.statistical_tests import (
    run_descriptive_stats,
    run_normality_and_homogeneity,
    run_group_comparison_ttests,
    run_anova_tests,
    run_manova,
    run_sector_and_video_preference_analysis
)
from analysis.attention_classifier import prepare_ml_data, train_and_evaluate_models
from analysis.report_generator import generate_csv_reports, generate_html_report

DEFAULT_OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reports")

def run_full_analysis(
    df: Optional[pd.DataFrame] = None,
    db: Optional[Session] = None,
    output_dir: str = DEFAULT_OUTPUT_DIR,
    include_gender_in_ml: bool = False
) -> Dict[str, Any]:
    """
    Executes the complete analysis pipeline.
    """
    os.makedirs(output_dir, exist_ok=True)
    
    # 1. Load Data & Dynamic Quality Thresholds from SystemSetting
    min_calib = 60.0
    min_valid_ratio = 0.70
    if df is None:
        if db is None:
            db_session = SessionLocal()
            try:
                raw_df = load_dataset_from_db(db_session)
                from backend.models import SystemSetting
                settings_map = {s.key: s.value for s in db_session.query(SystemSetting).all()}
                min_calib = float(settings_map.get("min_calibration_score", "60.0"))
                min_valid_ratio = float(settings_map.get("min_valid_sample_ratio", "0.70"))
            finally:
                db_session.close()
        else:
            raw_df = load_dataset_from_db(db)
            from backend.models import SystemSetting
            settings_map = {s.key: s.value for s in db.query(SystemSetting).all()}
            min_calib = float(settings_map.get("min_calibration_score", "60.0"))
            min_valid_ratio = float(settings_map.get("min_valid_sample_ratio", "0.70"))
    else:
        raw_df = df.copy()

    if raw_df.empty:
        return {
            "status": "bos_veri",
            "message": "Analiz için veri tabanında veya verilen tabloda kayıt bulunamadı."
        }

    # 2. Clean & Filter Data
    filtered_df, audit_log = clean_and_filter_data(
        raw_df,
        min_calibration_score=min_calib,
        min_valid_sample_ratio=min_valid_ratio,
    )

    if filtered_df.empty:
        msg = (
            f"Filtreleme kriterleri (kalibrasyon >= %{min_calib:g}, "
            f"geçerli örnek >= %{round(min_valid_ratio * 100)}) sonrasında geçerli kayıt kalmadı."
        )
        # Dışlama denetim raporunu yine de HTML olarak üret ki "Raporu Aç" 404 vermesin
        html_report_path = os.path.join(output_dir, "analysis_report.html")
        try:
            generate_html_report(
                audit_log,
                {"descriptive_stats": {}, "normality_homogeneity": {}, "group_ttests": {}, "anova": {}, "manova": {}},
                {"status": "filtrelendi_bos", "message": msg},
                html_report_path,
            )
        except Exception:
            pass
        return {
            "status": "filtrelendi_bos",
            "audit_log": audit_log,
            "message": msg,
            "generated_reports": {"html": html_report_path},
        }

    # 3. Statistical Inference
    descriptives = run_descriptive_stats(filtered_df)
    normality = run_normality_and_homogeneity(filtered_df)
    ttests = run_group_comparison_ttests(filtered_df)
    anova = run_anova_tests(filtered_df)
    manova = run_manova(filtered_df)
    survey_preferences = run_sector_and_video_preference_analysis(filtered_df)

    stats_results = {
        "descriptive_stats": descriptives,
        "normality_homogeneity": normality,
        "group_ttests": ttests,
        "anova": anova,
        "manova": manova,
        "survey_preferences": survey_preferences
    }

    # 4. ML Attention Classification
    ml_results = {}
    try:
        prepared_ml = prepare_ml_data(
            filtered_df,
            include_gender_experimentally=include_gender_in_ml
        )
        ml_results = train_and_evaluate_models(prepared_ml)
    except Exception as e:
        ml_results = {
            "status": "hata",
            "message": f"ML modelleme çalıştırılamadı: {str(e)}"
        }

    # 5. Generate Reports (HTML & CSV)
    csv_files = generate_csv_reports(stats_results, ml_results, output_dir)
    html_report_path = os.path.join(output_dir, "analysis_report.html")
    generate_html_report(audit_log, stats_results, ml_results, html_report_path)

    return {
        "status": "tamamlandi",
        "audit_log": audit_log,
        "statistics": stats_results,
        "machine_learning": ml_results,
        "generated_reports": {
            "html": html_report_path,
            "csv_files": csv_files
        }
    }

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Webcam Eye-Tracking Bilimsel Analiz Modülü")
    parser.add_argument("--csv", type=str, help="Veri tabanı yerine harici CSV dosyasından yükle", default=None)
    parser.add_argument("--output", type=str, help="Raporların kaydedileceği dizin", default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--include-gender-ml", action="store_true", help="Cinsiyet bilgisini ML modeline deneysel olarak dahil et")
    args = parser.parse_args()

    input_df = pd.read_csv(args.csv) if args.csv else None
    res = run_full_analysis(df=input_df, output_dir=args.output, include_gender_in_ml=args.include_gender_ml)
    print("Analiz tamamlandı:", res.get("status"))
    if "generated_reports" in res:
        print("HTML Rapor:", res["generated_reports"].get("html"))
