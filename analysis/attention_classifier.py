"""
Machine learning attention classification module.
Predicts participant self-reported attention level (dusuk: 1-2, orta: 3, yuksek: 4-5)
using eye movement metrics (fixations, saccades, pupil, blinks, entropy).

Crucial Scientific Constraints:
1. Participant-based split (GroupKFold or GroupShuffleSplit) to prevent data leakage 
   across trials of the same volunteer.
2. Gender/demographic data is NOT used as an input feature by default (prevents algorithmic bias).
3. Evaluates Random Forest and SVM with GridSearchCV hyperparameter tuning.
4. Generates Accuracy, Precision, Recall, Macro F1, and Confusion Matrix.
5. If score < 70%, reports "hedefin altında; veri kalitesi, etiket yapısı ve hiperparametreler gözden geçirilmeli"
   rather than plain failure.
"""

from typing import Dict, Any, List, Optional
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold, GridSearchCV
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
    classification_report
)

DEFAULT_FEATURE_COLUMNS = [
    "total_fixations_count",
    "avg_fixation_duration_ms",
    "median_fixation_duration_ms",
    "total_fixation_duration_ms",
    "total_saccades_count",
    "avg_saccade_velocity",
    "avg_relative_pupil_index",
    "pupil_variability",
    "blink_count",
    "blinks_per_minute",
    "screen_center_ratio",
    "gaze_entropy",
    "video_completion_rate",
    "valid_sample_ratio"
]

def prepare_ml_data(
    df: pd.DataFrame,
    feature_cols: Optional[List[str]] = None,
    include_gender_experimentally: bool = False
) -> Dict[str, Any]:
    """
    Extracts features (X), target labels (y), and participant groups for GroupKFold.
    Target labels:
      - 1, 2 -> 'dusuk'
      - 3    -> 'orta'
      - 4, 5 -> 'yuksek'
    """
    if feature_cols is None:
        feature_cols = [c for c in DEFAULT_FEATURE_COLUMNS if c in df.columns]

    df_clean = df.copy()
    
    # Ensure attention target exists
    if "attention_rating" not in df_clean.columns and "attention_category" not in df_clean.columns:
        raise ValueError("Veri setinde dikkat etiketi (attention_rating / attention_category) bulunamadı.")
        
    if "attention_category" not in df_clean.columns or df_clean["attention_category"].isnull().any():
        def map_rating(val):
            if pd.isnull(val):
                return None
            if val in [1, 2]:
                return "dusuk"
            elif val == 3:
                return "orta"
            elif val in [4, 5]:
                return "yuksek"
            return None
        df_clean["attention_category"] = df_clean["attention_rating"].apply(map_rating)

    required_cols = list(feature_cols) + ["attention_category", "participant_code"]
    if include_gender_experimentally and "gender_declaration" in df_clean.columns:
        required_cols.append("gender_declaration")

    sub = df_clean[required_cols].dropna()
    if sub.empty:
        raise ValueError("Eksik değerler elendikten sonra modelleme için kayıt kalmadı.")

    X = sub[feature_cols].copy()
    
    if include_gender_experimentally and "gender_declaration" in sub.columns:
        # One-hot encode gender if explicitly requested as an experimental setting
        gender_dummies = pd.get_dummies(sub["gender_declaration"], prefix="gender", drop_first=True)
        X = pd.concat([X, gender_dummies], axis=1)

    y = sub["attention_category"].values
    groups = sub["participant_code"].values

    return {
        "X": X,
        "y": y,
        "groups": groups,
        "feature_names": list(X.columns),
        "class_distribution": pd.Series(y).value_counts().to_dict(),
        "n_samples": len(X),
        "n_participants": len(np.unique(groups))
    }

def train_and_evaluate_models(
    prepared_data: Dict[str, Any],
    n_splits: int = 5
) -> Dict[str, Any]:
    """
    Trains Random Forest and SVM with GroupKFold cross-validation and hyperparameter optimization.
    """
    X = prepared_data["X"].values
    y = prepared_data["y"]
    groups = prepared_data["groups"]
    feature_names = prepared_data["feature_names"]
    unique_groups = len(np.unique(groups))
    
    if unique_groups < 3:
        return {
            "status": "yetersiz_katilimci",
            "message": f"Katılımcı bazlı modelleme için en az 3 farklı katılımcı gereklidir (Mevcut: {unique_groups})."
        }

    actual_splits = min(n_splits, unique_groups)
    gkf = GroupKFold(n_splits=actual_splits)

    classes = np.unique(y)
    classes.sort()

    models_config = {
        "RandomForest": {
            "pipeline": Pipeline([
                ("scaler", StandardScaler()),
                ("clf", RandomForestClassifier(random_state=42))
            ]),
            "param_grid": {
                "clf__n_estimators": [50, 100],
                "clf__max_depth": [None, 5, 10],
                "clf__min_samples_split": [2, 5]
            }
        },
        "SVM": {
            "pipeline": Pipeline([
                ("scaler", StandardScaler()),
                ("clf", SVC(probability=True, random_state=42))
            ]),
            "param_grid": {
                "clf__C": [0.1, 1.0, 10.0],
                "clf__kernel": ["rbf", "linear"],
                "clf__gamma": ["scale", "auto"]
            }
        }
    }

    results = {
        "status": "tamamlandi",
        "n_samples": prepared_data["n_samples"],
        "n_participants": unique_groups,
        "cv_folds": actual_splits,
        "class_distribution": prepared_data["class_distribution"],
        "models": {}
    }

    for model_name, cfg in models_config.items():
        # Out-of-fold predictions
        oof_preds = np.empty(len(y), dtype=object)
        best_params_per_fold = []

        for fold, (train_idx, val_idx) in enumerate(gkf.split(X, y, groups=groups)):
            X_train, y_train = X[train_idx], y[train_idx]
            X_val = X[val_idx]

            # Inner CV with GridSearchCV
            grid = GridSearchCV(
                cfg["pipeline"],
                cfg["param_grid"],
                cv=min(3, len(np.unique(groups[train_idx]))),
                scoring="f1_macro",
                n_jobs=-1
            )
            grid.fit(X_train, y_train)
            best_params_per_fold.append(grid.best_params_)

            pred = grid.predict(X_val)
            oof_preds[val_idx] = pred

        # Global metrics from out-of-fold predictions
        acc = accuracy_score(y, oof_preds)
        precision, recall, f1, _ = precision_recall_fscore_support(
            y, oof_preds, average="macro", zero_division=0
        )
        cm = confusion_matrix(y, oof_preds, labels=classes)
        report_dict = classification_report(y, oof_preds, output_dict=True, zero_division=0)

        # Performance assessment note
        note = "Model hedef performansı (>%70) sağladı."
        if acc < 0.70:
            note = "Performans %70 hedefinin altında; veri kalitesi, etiket yapısı ve hiperparametreler gözden geçirilmeli."

        # Feature importances for Random Forest
        feature_importances = []
        if model_name == "RandomForest":
            final_rf = RandomForestClassifier(random_state=42)
            final_rf.fit(StandardScaler().fit_transform(X), y)
            for fname, imp in zip(feature_names, final_rf.feature_importances_):
                feature_importances.append({"feature": fname, "importance": round(float(imp), 4)})
            feature_importances.sort(key=lambda x: x["importance"], reverse=True)

        results["models"][model_name] = {
            "accuracy": round(float(acc), 4),
            "macro_precision": round(float(precision), 4),
            "macro_recall": round(float(recall), 4),
            "macro_f1": round(float(f1), 4),
            "confusion_matrix": {
                "labels": list(classes),
                "matrix": cm.tolist()
            },
            "classification_report": report_dict,
            "performance_assessment": note,
            "best_hyperparameters_sample": best_params_per_fold[0] if best_params_per_fold else {},
            "feature_importances": feature_importances
        }

    return results
