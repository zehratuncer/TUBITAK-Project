"""
Pipeline for loading, cleaning, and filtering eye-tracking experimental data.
Filters based on calibration accuracy (>= 80%) and valid sample ratio (>= 70%).
Auditable exclusion tracking ensuring no data decisions are silently executed.
"""

from typing import Tuple, Dict, Any, List
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from backend.models import Session as DBSession, Participant, Trial, Video, DerivedFeature, SurveyResponse

def load_dataset_from_db(db: Session) -> pd.DataFrame:
    """
    Loads unified trial-level records joined across Participant, Session, Trial, Video, 
    SurveyResponse, and DerivedFeature.
    """
    query = (
        db.query(
            Participant.participant_code,
            Participant.gender_declaration,
            Participant.age_group,
            DBSession.id.label("session_id"),
            DBSession.calibration_score,
            DBSession.calibration_quality,
            DBSession.quality_status.label("session_quality_status"),
            DBSession.device_type,
            DBSession.browser_info,
            Trial.id.label("trial_id"),
            Trial.presentation_order,
            Trial.valid_samples_ratio.label("trial_valid_samples_ratio"),
            Trial.is_valid.label("trial_is_valid"),
            Video.id.label("video_id"),
            Video.title.label("video_title"),
            Video.sector.label("video_sector"),
            Video.duration_seconds.label("video_duration"),
            SurveyResponse.attention_rating,
            SurveyResponse.liking_rating,
            SurveyResponse.familiarity,
            SurveyResponse.technical_issues,
            SurveyResponse.attention_category,
            DerivedFeature.valid_sample_ratio,
            DerivedFeature.total_fixations_count,
            DerivedFeature.avg_fixation_duration_ms,
            DerivedFeature.median_fixation_duration_ms,
            DerivedFeature.total_fixation_duration_ms,
            DerivedFeature.total_saccades_count,
            DerivedFeature.avg_saccade_velocity,
            DerivedFeature.avg_relative_pupil_index,
            DerivedFeature.pupil_variability,
            DerivedFeature.blink_count,
            DerivedFeature.blinks_per_minute,
            DerivedFeature.screen_center_ratio,
            DerivedFeature.gaze_entropy,
            DerivedFeature.video_completion_rate,
            DerivedFeature.quality_events_count
        )
        .join(DBSession, Participant.id == DBSession.participant_id)
        .join(Trial, DBSession.id == Trial.session_id)
        .join(Video, Trial.video_id == Video.id)
        .outerjoin(SurveyResponse, Trial.id == SurveyResponse.trial_id)
        .outerjoin(DerivedFeature, Trial.id == DerivedFeature.trial_id)
    )

    records = [row._asdict() for row in query.all()]
    if not records:
        return pd.DataFrame()
    return pd.DataFrame(records)

def clean_and_filter_data(
    df: pd.DataFrame,
    min_calibration_score: float = 80.0,
    min_valid_sample_ratio: float = 0.70,
    exclude_marked_invalid: bool = True
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Applies auditable filtering rules to trial datasets.
    
    Rules:
    1. Exclude session if calibration_score < min_calibration_score (default 80%)
    2. Exclude trial if valid_sample_ratio < min_valid_sample_ratio (default 70% or 0.70)
    3. Exclude trial/session if admin marked quality_status == 'gecersiz' or trial_is_valid is False
    
    Returns:
        filtered_df: pd.DataFrame
        audit_log: Dict containing detailed counts and reasons for exclusion.
    """
    audit_log = {
        "total_records": len(df),
        "excluded_calibration": 0,
        "excluded_valid_samples": 0,
        "excluded_manual_invalid": 0,
        "retained_records": 0,
        "exclusion_details": []
    }
    
    if df.empty:
        return df, audit_log

    df = df.copy()
    
    # Normalize ratios if represented as percentages (e.g. 70 vs 0.70)
    if "valid_sample_ratio" in df.columns:
        df["valid_sample_ratio"] = df["valid_sample_ratio"].apply(
            lambda x: x / 100.0 if pd.notnull(x) and x > 1.0 else x
        )
    
    retained_mask = pd.Series(True, index=df.index)
    
    # 1. Calibration Filter
    if "calibration_score" in df.columns:
        calib_mask = df["calibration_score"].fillna(0) >= min_calibration_score
        failed_calib = ~calib_mask
        audit_log["excluded_calibration"] = int(failed_calib.sum())
        for idx in df[failed_calib].index:
            audit_log["exclusion_details"].append({
                "trial_id": df.loc[idx, "trial_id"] if "trial_id" in df.columns else None,
                "session_id": df.loc[idx, "session_id"] if "session_id" in df.columns else None,
                "reason": f"Düşük kalibrasyon skoru: {df.loc[idx, 'calibration_score']}% (Eşik: {min_calibration_score}%)"
            })
        retained_mask = retained_mask & calib_mask

    # 2. Valid Sample Ratio Filter
    if "valid_sample_ratio" in df.columns:
        sample_mask = df["valid_sample_ratio"].fillna(0) >= min_valid_sample_ratio
        failed_sample = retained_mask & (~sample_mask)
        audit_log["excluded_valid_samples"] = int(failed_sample.sum())
        for idx in df[failed_sample].index:
            val = round(float(df.loc[idx, "valid_sample_ratio"]) * 100, 1)
            audit_log["exclusion_details"].append({
                "trial_id": df.loc[idx, "trial_id"] if "trial_id" in df.columns else None,
                "session_id": df.loc[idx, "session_id"] if "session_id" in df.columns else None,
                "reason": f"Yetersiz geçerli örnek oranı: %{val} (Eşik: %{min_valid_sample_ratio * 100})"
            })
        retained_mask = retained_mask & sample_mask

    # 3. Manual Invalid Mark Filter
    if exclude_marked_invalid:
        manual_mask = pd.Series(True, index=df.index)
        if "session_quality_status" in df.columns:
            manual_mask = manual_mask & (df["session_quality_status"] != "gecersiz")
        if "trial_is_valid" in df.columns:
            manual_mask = manual_mask & (df["trial_is_valid"] != False)
            
        failed_manual = retained_mask & (~manual_mask)
        audit_log["excluded_manual_invalid"] = int(failed_manual.sum())
        for idx in df[failed_manual].index:
            audit_log["exclusion_details"].append({
                "trial_id": df.loc[idx, "trial_id"] if "trial_id" in df.columns else None,
                "session_id": df.loc[idx, "session_id"] if "session_id" in df.columns else None,
                "reason": "Yönetici tarafından 'geçersiz' olarak işaretlenmiş veya deneme geçersiz sayılmış."
            })
        retained_mask = retained_mask & manual_mask

    filtered_df = df[retained_mask].copy()
    audit_log["retained_records"] = len(filtered_df)
    
    return filtered_df, audit_log
