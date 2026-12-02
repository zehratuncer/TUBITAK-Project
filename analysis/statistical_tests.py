"""
Statistical inference and hypothesis testing module for eye-tracking metrics.
Includes:
- Descriptive statistics (Mean, Median, Std, IQR)
- Normality testing (Shapiro-Wilk)
- Homogeneity of variance (Levene's test)
- Group comparisons: Independent two-sample t-test / Welch's t-test
- Cohen's d effect size calculations with 95% Confidence Intervals
- One-way and Two-way ANOVA (e.g., Sector x Gender on Fixation Duration)
- Multivariate Analysis of Variance (MANOVA)
"""

from typing import Dict, Any, List, Optional
import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm
from statsmodels.formula.api import ols
from statsmodels.multivariate.manova import MANOVA

EYE_TRACKING_NUMERIC_METRICS = [
    "total_fixations_count",
    "avg_fixation_duration_ms",
    "total_fixation_duration_ms",
    "total_saccades_count",
    "avg_saccade_velocity",
    "avg_relative_pupil_index",
    "pupil_variability",
    "blinks_per_minute",
    "screen_center_ratio",
    "gaze_entropy",
    "liking_rating",
    "attention_rating"
]

def compute_cohens_d(group1: np.ndarray, group2: np.ndarray) -> float:
    """Calculates Cohen's d effect size between two independent groups."""
    n1, n2 = len(group1), len(group2)
    if n1 < 2 or n2 < 2:
        return 0.0
    var1 = np.var(group1, ddof=1)
    var2 = np.var(group2, ddof=1)
    pooled_sd = np.sqrt(((n1 - 1) * var1 + (n2 - 1) * var2) / (n1 + n2 - 2))
    if pooled_sd == 0:
        return 0.0
    return float((np.mean(group1) - np.mean(group2)) / pooled_sd)

def compute_confidence_interval(data: np.ndarray, confidence: float = 0.95) -> Dict[str, float]:
    """Calculates mean and confidence interval for given 1D array."""
    n = len(data)
    if n < 2:
        mean_val = float(np.mean(data)) if n == 1 else 0.0
        return {"mean": mean_val, "ci_lower": mean_val, "ci_upper": mean_val}
    mean = np.mean(data)
    sem = stats.sem(data)
    margin = sem * stats.t.ppf((1 + confidence) / 2.0, n - 1)
    return {
        "mean": float(mean),
        "ci_lower": float(mean - margin),
        "ci_upper": float(mean + margin)
    }

def run_descriptive_stats(df: pd.DataFrame, metrics: Optional[List[str]] = None) -> List[Dict[str, Any]]:
    """Calculates summary descriptive statistics for eye-tracking metrics."""
    if metrics is None:
        metrics = [m for m in EYE_TRACKING_NUMERIC_METRICS if m in df.columns]
    
    results = []
    for m in metrics:
        s = df[m].dropna()
        if len(s) == 0:
            continue
        ci = compute_confidence_interval(s.values)
        results.append({
            "metric": m,
            "count": int(len(s)),
            "mean": round(float(s.mean()), 3),
            "std": round(float(s.std(ddof=1)), 3) if len(s) > 1 else 0.0,
            "median": round(float(s.median()), 3),
            "q25": round(float(s.quantile(0.25)), 3),
            "q75": round(float(s.quantile(0.75)), 3),
            "ci_95_lower": round(ci["ci_lower"], 3),
            "ci_95_upper": round(ci["ci_upper"], 3),
            "min": round(float(s.min()), 3),
            "max": round(float(s.max()), 3)
        })
    return results

def run_normality_and_homogeneity(
    df: pd.DataFrame, 
    group_col: str = "gender_declaration", 
    groups: List[str] = ["kadin", "erkek"],
    metrics: Optional[List[str]] = None
) -> List[Dict[str, Any]]:
    """
    Performs Shapiro-Wilk normality tests for each group and Levene's test for equality of variance.
    """
    if metrics is None:
        metrics = [m for m in EYE_TRACKING_NUMERIC_METRICS if m in df.columns]
        
    results = []
    for m in metrics:
        data_g1 = df[df[group_col] == groups[0]][m].dropna().values
        data_g2 = df[df[group_col] == groups[1]][m].dropna().values
        
        entry = {
            "metric": m,
            f"n_{groups[0]}": len(data_g1),
            f"n_{groups[1]}": len(data_g2),
            f"shapiro_p_{groups[0]}": None,
            f"shapiro_normality_{groups[0]}": None,
            f"shapiro_p_{groups[1]}": None,
            f"shapiro_normality_{groups[1]}": None,
            "levene_stat": None,
            "levene_p": None,
            "equal_variance": None
        }
        
        # Shapiro test (requires 3 <= n <= 5000)
        if len(data_g1) >= 3:
            stat1, p1 = stats.shapiro(data_g1)
            entry[f"shapiro_p_{groups[0]}"] = round(float(p1), 4)
            entry[f"shapiro_normality_{groups[0]}"] = bool(p1 >= 0.05)
            
        if len(data_g2) >= 3:
            stat2, p2 = stats.shapiro(data_g2)
            entry[f"shapiro_p_{groups[1]}"] = round(float(p2), 4)
            entry[f"shapiro_normality_{groups[1]}"] = bool(p2 >= 0.05)
            
        # Levene test
        if len(data_g1) >= 2 and len(data_g2) >= 2:
            l_stat, l_p = stats.levene(data_g1, data_g2, center="median")
            entry["levene_stat"] = round(float(l_stat), 3)
            entry["levene_p"] = round(float(l_p), 4)
            entry["equal_variance"] = bool(l_p >= 0.05)
            
        results.append(entry)
    return results

def run_group_comparison_ttests(
    df: pd.DataFrame,
    group_col: str = "gender_declaration",
    groups: List[str] = ["kadin", "erkek"],
    metrics: Optional[List[str]] = None
) -> List[Dict[str, Any]]:
    """
    Computes Independent Samples Student's / Welch's t-test between two groups (e.g. kadin vs erkek).
    Computes Cohen's d effect size and mean differences.
    """
    if metrics is None:
        metrics = [m for m in EYE_TRACKING_NUMERIC_METRICS if m in df.columns]
        
    results = []
    for m in metrics:
        g1 = df[df[group_col] == groups[0]][m].dropna().values
        g2 = df[df[group_col] == groups[1]][m].dropna().values
        
        n1, n2 = len(g1), len(g2)
        if n1 < 2 or n2 < 2:
            results.append({
                "metric": m,
                "status": "yetersiz_orneklem",
                "message": f"Yetersiz örneklem ({groups[0]}: {n1}, {groups[1]}: {n2})"
            })
            continue
            
        # Test equal variance
        equal_var = True
        try:
            _, lev_p = stats.levene(g1, g2)
            equal_var = bool(lev_p >= 0.05)
        except Exception:
            equal_var = False
            
        t_stat, p_val = stats.ttest_ind(g1, g2, equal_var=equal_var)
        d_val = compute_cohens_d(g1, g2)
        ci_diff = compute_confidence_interval(g1)["mean"] - compute_confidence_interval(g2)["mean"]
        
        # Effect size classification
        abs_d = abs(d_val)
        effect_label = "İhmal edilebilir"
        if abs_d >= 0.8:
            effect_label = "Büyük"
        elif abs_d >= 0.5:
            effect_label = "Orta"
        elif abs_d >= 0.2:
            effect_label = "Küçük"

        results.append({
            "metric": m,
            "status": "tamamlandi",
            f"mean_{groups[0]}": round(float(np.mean(g1)), 3),
            f"std_{groups[0]}": round(float(np.std(g1, ddof=1)), 3),
            f"n_{groups[0]}": int(n1),
            f"mean_{groups[1]}": round(float(np.mean(g2)), 3),
            f"std_{groups[1]}": round(float(np.std(g2, ddof=1)), 3),
            f"n_{groups[1]}": int(n2),
            "mean_difference": round(float(ci_diff), 3),
            "equal_variance_assumed": equal_var,
            "t_statistic": round(float(t_stat), 3),
            "p_value": round(float(p_val), 4),
            "statistically_significant": bool(p_val < 0.05),
            "cohens_d": round(float(d_val), 3),
            "effect_size_magnitude": effect_label
        })
    return results

def run_anova_tests(
    df: pd.DataFrame,
    dependent_var: str = "avg_fixation_duration_ms",
    factor_vars: List[str] = ["gender_declaration", "video_sector"]
) -> Dict[str, Any]:
    """
    Performs One-Way or Two-Way ANOVA with interaction term.
    Model: dependent_var ~ C(factor_vars[0]) * C(factor_vars[1])
    """
    valid_cols = [dependent_var] + factor_vars
    clean_sub = df[valid_cols].dropna()
    
    if len(clean_sub) < 10:
        return {
            "status": "yetersiz_orneklem",
            "message": "ANOVA için en az 10 geçerli gözlem gereklidir."
        }
        
    try:
        if len(factor_vars) == 1:
            formula = f"{dependent_var} ~ C({factor_vars[0]})"
        else:
            formula = f"{dependent_var} ~ C({factor_vars[0]}) * C({factor_vars[1]})"
            
        model = ols(formula, data=clean_sub).fit()
        anova_table = sm.stats.anova_lm(model, typ=2)
        
        parsed_table = []
        for idx, row in anova_table.iterrows():
            parsed_table.append({
                "source": str(idx),
                "sum_sq": round(float(row["sum_sq"]), 3),
                "df": int(row["df"]) if pd.notnull(row["df"]) else 0,
                "f_statistic": round(float(row["F"]), 3) if pd.notnull(row["F"]) else None,
                "p_value": round(float(row["PR(>F)"]), 4) if pd.notnull(row["PR(>F)"]) else None,
                "significant": bool(row["PR(>F)"] < 0.05) if pd.notnull(row["PR(>F)"]) else False
            })
            
        return {
            "status": "tamamlandi",
            "dependent_variable": dependent_var,
            "factors": factor_vars,
            "n_observations": len(clean_sub),
            "r_squared": round(float(model.rsquared), 4),
            "anova_table": parsed_table
        }
    except Exception as e:
        return {
            "status": "hata",
            "message": str(e)
        }

def run_manova(
    df: pd.DataFrame,
    dependent_vars: List[str] = ["avg_fixation_duration_ms", "total_fixations_count", "avg_saccade_velocity"],
    group_col: str = "gender_declaration"
) -> Dict[str, Any]:
    """
    Performs Multivariate Analysis of Variance (MANOVA) on multiple eye-tracking metrics simultaneously.
    """
    cols = [col for col in dependent_vars if col in df.columns] + [group_col]
    sub = df[cols].dropna()
    
    if len(sub) < 15 or len(sub[group_col].unique()) < 2:
        return {
            "status": "yetersiz_orneklem",
            "message": "MANOVA için yeterli veri veya grup çeşitliliği bulunmuyor."
        }
        
    try:
        formula = f"{' + '.join(dependent_vars)} ~ C({group_col})"
        manova = MANOVA.from_formula(formula, data=sub)
        mv_test = manova.mv_test()
        
        term_summary = []
        for term, summary in mv_test.results.items():
            stat_df = summary["stat"]
            for test_name, row in stat_df.iterrows():
                term_summary.append({
                    "factor": term,
                    "statistic_type": str(test_name),
                    "value": round(float(row["Value"]), 4),
                    "f_statistic": round(float(row["F Value"]), 3),
                    "p_value": round(float(row["Pr > F"]), 4),
                    "significant": bool(row["Pr > F"] < 0.05)
                })
                
        return {
            "status": "tamamlandi",
            "dependent_variables": dependent_vars,
            "group_variable": group_col,
            "n_observations": len(sub),
            "results": term_summary
        }
    except Exception as e:
        return {
            "status": "hata",
            "message": str(e)
        }


def _summarize_group_preference(sub: pd.DataFrame, group_name: str, level: str) -> Dict[str, Any]:
    liking_all = sub["liking_rating"].dropna() if "liking_rating" in sub.columns else pd.Series(dtype=float)
    attn_all = sub["attention_rating"].dropna() if "attention_rating" in sub.columns else pd.Series(dtype=float)

    f_sub = sub[sub["gender_declaration"] == "kadin"] if "gender_declaration" in sub.columns else sub.iloc[0:0]
    m_sub = sub[sub["gender_declaration"] == "erkek"] if "gender_declaration" in sub.columns else sub.iloc[0:0]

    f_liking = f_sub["liking_rating"].dropna() if "liking_rating" in f_sub.columns else pd.Series(dtype=float)
    m_liking = m_sub["liking_rating"].dropna() if "liking_rating" in m_sub.columns else pd.Series(dtype=float)
    f_attn = f_sub["attention_rating"].dropna() if "attention_rating" in f_sub.columns else pd.Series(dtype=float)
    m_attn = m_sub["attention_rating"].dropna() if "attention_rating" in m_sub.columns else pd.Series(dtype=float)

    mean_f = round(float(f_liking.mean()), 2) if len(f_liking) > 0 else None
    mean_m = round(float(m_liking.mean()), 2) if len(m_liking) > 0 else None
    mean_f_attn = round(float(f_attn.mean()), 2) if len(f_attn) > 0 else None
    mean_m_attn = round(float(m_attn.mean()), 2) if len(m_attn) > 0 else None

    p_value = None
    cohens_d = None
    stat_sig = False
    if len(f_liking) >= 2 and len(m_liking) >= 2:
        try:
            _, p_val = stats.ttest_ind(f_liking.values, m_liking.values, equal_var=False)
            if not np.isnan(p_val):
                p_value = round(float(p_val), 4)
                stat_sig = bool(p_val < 0.05)
            d_val = compute_cohens_d(f_liking.values, m_liking.values)
            if not np.isnan(d_val):
                cohens_d = round(float(d_val), 3)
        except Exception:
            pass

    if mean_f is not None and mean_m is not None:
        if mean_f > mean_m + 0.05:
            higher_group = "Kadın"
        elif mean_m > mean_f + 0.05:
            higher_group = "Erkek"
        else:
            higher_group = "Eşit"
        summary = (
            f"{group_name}: Kadın ort. beğeni {mean_f}/5 (n={len(f_liking)}), "
            f"Erkek ort. beğeni {mean_m}/5 (n={len(m_liking)}) — Daha yüksek beğeni: {higher_group}."
        )
    elif mean_f is not None:
        higher_group = "Sadece Kadın Verisi"
        summary = f"{group_name}: Yalnızca Kadın katılımcı verisi var (ort. {mean_f}/5, n={len(f_liking)})."
    elif mean_m is not None:
        higher_group = "Sadece Erkek Verisi"
        summary = f"{group_name}: Yalnızca Erkek katılımcı verisi var (ort. {mean_m}/5, n={len(m_liking)})."
    else:
        higher_group = "Veri Yok"
        summary = f"{group_name}: Henüz beğeni anketi verisi bulunmuyor."

    return {
        "level": level,
        "name": group_name,
        "n_total": int(len(liking_all)),
        "mean_liking_overall": round(float(liking_all.mean()), 2) if len(liking_all) > 0 else None,
        "mean_attention_overall": round(float(attn_all.mean()), 2) if len(attn_all) > 0 else None,
        "n_kadin": int(len(f_liking)),
        "mean_liking_kadin": mean_f,
        "mean_attention_kadin": mean_f_attn,
        "n_erkek": int(len(m_liking)),
        "mean_liking_erkek": mean_m,
        "mean_attention_erkek": mean_m_attn,
        "higher_liking_group": higher_group,
        "p_value": p_value,
        "cohens_d": cohens_d,
        "statistically_significant": stat_sig,
        "summary": summary,
    }


def run_sector_and_video_preference_analysis(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Compares self-report liking_rating and attention_rating between female and male participants
    broken down by sector and by individual video (e.g., Kozmetik: Kadın vs Erkek).
    """
    if df.empty or "liking_rating" not in df.columns:
        return {"by_sector": [], "by_video": []}

    by_sector = []
    sector_col = "video_sector" if "video_sector" in df.columns else ("sector" if "sector" in df.columns else None)
    if sector_col:
        for sector_name, sub in df.groupby(sector_col, dropna=True):
            by_sector.append(_summarize_group_preference(sub, str(sector_name), "sector"))
        by_sector.sort(key=lambda r: (r["mean_liking_overall"] or 0), reverse=True)

    by_video = []
    if "video_title" in df.columns:
        for video_name, sub in df.groupby("video_title", dropna=True):
            by_video.append(_summarize_group_preference(sub, str(video_name), "video"))
        by_video.sort(key=lambda r: (r["mean_liking_overall"] or 0), reverse=True)

    return {
        "by_sector": by_sector,
        "by_video": by_video,
    }
