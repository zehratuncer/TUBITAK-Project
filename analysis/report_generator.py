"""
Comprehensive report generator for eye-tracking statistical and ML analysis.
Produces:
- Comprehensive HTML report with styled tables, metrics, and interpretations.
- Structured CSV exports for inferential stats and model metrics.
"""

from typing import Dict, Any, List
import os
import pandas as pd
from datetime import datetime

def generate_csv_reports(
    stats_results: Dict[str, Any],
    ml_results: Dict[str, Any],
    output_dir: str
) -> Dict[str, str]:
    """
    Exports analysis results to structured CSV tables.
    """
    os.makedirs(output_dir, exist_ok=True)
    generated_files = {}

    # 1. Descriptive stats CSV
    if "descriptive_stats" in stats_results and stats_results["descriptive_stats"]:
        df_desc = pd.DataFrame(stats_results["descriptive_stats"])
        p = os.path.join(output_dir, "statistical_descriptives.csv")
        df_desc.to_csv(p, index=False, encoding="utf-8-sig")
        generated_files["descriptives"] = p

    # 2. T-Test comparisons CSV
    if "group_ttests" in stats_results and stats_results["group_ttests"]:
        df_ttest = pd.DataFrame(stats_results["group_ttests"])
        p = os.path.join(output_dir, "statistical_ttests_gender.csv")
        df_ttest.to_csv(p, index=False, encoding="utf-8-sig")
        generated_files["ttests"] = p

    # 3. Normality & Levene CSV
    if "normality_homogeneity" in stats_results and stats_results["normality_homogeneity"]:
        df_norm = pd.DataFrame(stats_results["normality_homogeneity"])
        p = os.path.join(output_dir, "statistical_assumptions.csv")
        df_norm.to_csv(p, index=False, encoding="utf-8-sig")
        generated_files["assumptions"] = p

    # 4. Survey Preference (Sector & Video x Gender) CSV
    survey_prefs = stats_results.get("survey_preferences", {})
    pref_rows = (survey_prefs.get("by_sector", []) if isinstance(survey_prefs, dict) else []) + (
        survey_prefs.get("by_video", []) if isinstance(survey_prefs, dict) else []
    )
    if pref_rows:
        df_pref = pd.DataFrame(pref_rows)
        p = os.path.join(output_dir, "statistical_survey_preferences.csv")
        df_pref.to_csv(p, index=False, encoding="utf-8-sig")
        generated_files["survey_preferences"] = p

    # 5. ML model summary CSV
    if "models" in ml_results and ml_results["models"]:
        rows = []
        for model_name, mdata in ml_results["models"].items():
            rows.append({
                "model_name": model_name,
                "accuracy": mdata.get("accuracy"),
                "macro_f1": mdata.get("macro_f1"),
                "macro_precision": mdata.get("macro_precision"),
                "macro_recall": mdata.get("macro_recall"),
                "assessment": mdata.get("performance_assessment")
            })
        df_ml = pd.DataFrame(rows)
        p = os.path.join(output_dir, "ml_model_evaluation.csv")
        df_ml.to_csv(p, index=False, encoding="utf-8-sig")
        generated_files["ml_evaluation"] = p

    return generated_files

def generate_html_report(
    audit_log: Dict[str, Any],
    stats_results: Dict[str, Any],
    ml_results: Dict[str, Any],
    output_filepath: str
) -> str:
    """
    Renders a comprehensive, self-contained HTML analysis report.
    """
    os.makedirs(os.path.dirname(os.path.abspath(output_filepath)), exist_ok=True)
    now_str = datetime.now().strftime("%d.%m.%Y %H:%M")

    # Audit summary
    total = audit_log.get("total_records", 0)
    retained = audit_log.get("retained_records", 0)
    ex_calib = audit_log.get("excluded_calibration", 0)
    ex_valid = audit_log.get("excluded_valid_samples", 0)
    ex_manual = audit_log.get("excluded_manual_invalid", 0)

    # Build Survey Preference (Sector & Video x Gender) rows
    survey_prefs = stats_results.get("survey_preferences", {}) if isinstance(stats_results, dict) else {}
    pref_sector_rows = ""
    for item in survey_prefs.get("by_sector", []):
        k_txt = f"{item.get('mean_liking_kadin')}/5 (n={item.get('n_kadin')})" if item.get("mean_liking_kadin") is not None else "-"
        e_txt = f"{item.get('mean_liking_erkek')}/5 (n={item.get('n_erkek')})" if item.get("mean_liking_erkek") is not None else "-"
        p_txt = f"{item.get('p_value')}" if item.get("p_value") is not None else "n<2"
        pref_sector_rows += f"""
        <tr>
            <td><strong>{item.get('name')}</strong></td>
            <td>{item.get('mean_liking_overall', '-')}/5 (n={item.get('n_total', 0)})</td>
            <td>{k_txt}</td>
            <td>{e_txt}</td>
            <td><strong>{item.get('higher_liking_group', '-')}</strong></td>
            <td>{p_txt}</td>
        </tr>
        """
    if not pref_sector_rows:
        pref_sector_rows = '<tr><td colspan="6" class="text-muted">Sektör bazlı beğeni verisi bulunmuyor.</td></tr>'

    # Build T-test table rows
    ttest_rows = ""
    for r in stats_results.get("group_ttests", []):
        if r.get("status") == "tamamlandi":
            sig_badge = '<span class="badge badge-success">p &lt; 0.05</span>' if r.get("statistically_significant") else '<span class="badge badge-neutral">Anlamsız</span>'
            ttest_rows += f"""
            <tr>
                <td><strong>{r.get('metric')}</strong></td>
                <td>{r.get('mean_kadin', '-')} ± {r.get('std_kadin', '-')} (n={r.get('n_kadin')})</td>
                <td>{r.get('mean_erkek', '-')} ± {r.get('std_erkek', '-')} (n={r.get('n_erkek')})</td>
                <td>{r.get('t_statistic', '-')}</td>
                <td>{r.get('p_value', '-')}</td>
                <td>{sig_badge}</td>
                <td>{r.get('cohens_d', '-')} ({r.get('effect_size_magnitude')})</td>
            </tr>
            """
        else:
            ttest_rows += f"""
            <tr>
                <td><strong>{r.get('metric')}</strong></td>
                <td colspan="6" style="color: #64748b;">{r.get('message', 'Yetersiz veri')}</td>
            </tr>
            """

    # Build Descriptive table rows
    desc_rows = ""
    for r in stats_results.get("descriptive_stats", []):
        desc_rows += f"""
        <tr>
            <td><strong>{r.get('metric')}</strong></td>
            <td>{r.get('count')}</td>
            <td>{r.get('mean')}</td>
            <td>{r.get('std')}</td>
            <td>{r.get('median')}</td>
            <td>[{r.get('ci_95_lower')}, {r.get('ci_95_upper')}]</td>
            <td>{r.get('min')} - {r.get('max')}</td>
        </tr>
        """

    # Build ML models cards
    ml_cards = ""
    for model_name, mdata in ml_results.get("models", {}).items():
        acc = round(mdata.get("accuracy", 0) * 100, 1)
        f1 = round(mdata.get("macro_f1", 0) * 100, 1)
        prec = round(mdata.get("macro_precision", 0) * 100, 1)
        rec = round(mdata.get("macro_recall", 0) * 100, 1)
        note = mdata.get("performance_assessment", "")
        
        # Confusion matrix HTML
        cm = mdata.get("confusion_matrix", {})
        cm_labels = cm.get("labels", [])
        cm_matrix = cm.get("matrix", [])
        
        cm_html = "<table class='cm-table'><thead><tr><th>Gerçek \\ Tahmin</th>"
        for l in cm_labels:
            cm_html += f"<th>{l.capitalize()}</th>"
        cm_html += "</tr></thead><tbody>"
        for i, row in enumerate(cm_matrix):
            cm_html += f"<tr><th>{cm_labels[i].capitalize()}</th>"
            for val in row:
                cm_html += f"<td>{val}</td>"
            cm_html += "</tr>"
        cm_html += "</tbody></table>"

        # Top features
        top_feats = mdata.get("feature_importances", [])[:5]
        feats_html = "<ul>"
        for tf in top_feats:
            feats_html += f"<li><code>{tf['feature']}</code>: {tf['importance']}</li>"
        feats_html += "</ul>" if top_feats else "<p class='text-muted'>Mevcut değil</p>"

        ml_cards += f"""
        <div class="card">
            <h3>{model_name} Modeli (GroupKFold CV)</h3>
            <div class="grid-metrics">
                <div class="metric-box">
                    <span class="metric-val">{acc}%</span>
                    <span class="metric-lbl">Doğruluk (Accuracy)</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val">{f1}%</span>
                    <span class="metric-lbl">Macro F1 Skoru</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val">{prec}%</span>
                    <span class="metric-lbl">Macro Hassasiyet</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val">{rec}%</span>
                    <span class="metric-lbl">Macro Duyarlılık</span>
                </div>
            </div>
            <p class="status-note"><strong>Değerlendirme:</strong> {note}</p>
            <div class="model-details-grid">
                <div>
                    <h4>Karışıklık Matrisi (Confusion Matrix)</h4>
                    {cm_html}
                </div>
                <div>
                    <h4>Önem Derecesi En Yüksek Öznitelikler</h4>
                    {feats_html}
                </div>
            </div>
        </div>
        """

    html_content = f"""<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Webcam Eye-Tracking Bilimsel Analiz ve Makine Öğrenimi Raporu</title>
    <style>
        body {{
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background-color: #f8fafc;
            color: #1e293b;
            margin: 0;
            padding: 30px;
            line-height: 1.6;
        }}
        .container {{
            max-width: 1100px;
            margin: 0 auto;
        }}
        .header {{
            background: linear-gradient(135deg, #1e3a8a, #3b82f6);
            color: white;
            padding: 24px;
            border-radius: 12px;
            margin-bottom: 24px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }}
        .header h1 {{ margin: 0 0 8px 0; font-size: 24px; }}
        .header p {{ margin: 0; opacity: 0.9; font-size: 14px; }}
        .card {{
            background: white;
            padding: 24px;
            border-radius: 10px;
            margin-bottom: 24px;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            border: 1px solid #e2e8f0;
        }}
        h2 {{ color: #0f172a; margin-top: 0; font-size: 18px; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; }}
        h3 {{ color: #1e293b; font-size: 16px; margin-top: 0; }}
        h4 {{ color: #475569; font-size: 14px; margin-bottom: 6px; }}
        table {{
            width: 100%;
            border-collapse: collapse;
            font-size: 13px;
            margin-top: 12px;
        }}
        th, td {{
            padding: 10px 12px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }}
        th {{
            background-color: #f8fafc;
            color: #475569;
            font-weight: 600;
        }}
        tr:hover {{ background-color: #f1f5f9; }}
        .badge {{
            display: inline-block;
            padding: 3px 8px;
            border-radius: 9999px;
            font-size: 11px;
            font-weight: 600;
        }}
        .badge-success {{ background-color: #dcfce7; color: #166534; }}
        .badge-neutral {{ background-color: #f1f5f9; color: #64748b; }}
        .badge-warning {{ background-color: #fef3c7; color: #92400e; }}
        .grid-audit {{
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 16px;
            margin-top: 12px;
        }}
        .grid-metrics {{
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
            gap: 12px;
            margin: 16px 0;
        }}
        .metric-box {{
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 12px;
            border-radius: 8px;
            text-align: center;
        }}
        .metric-val {{ display: block; font-size: 20px; font-weight: bold; color: #2563eb; }}
        .metric-lbl {{ font-size: 12px; color: #64748b; }}
        .status-note {{
            background-color: #eff6ff;
            border-left: 4px solid #3b82f6;
            padding: 10px 14px;
            font-size: 13px;
            margin: 12px 0;
        }}
        .cm-table {{
            width: auto;
            border: 1px solid #cbd5e1;
            margin-top: 6px;
        }}
        .cm-table th, .cm-table td {{
            padding: 6px 12px;
            text-align: center;
            border: 1px solid #e2e8f0;
        }}
        .model-details-grid {{
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-top: 16px;
        }}
        code {{ background: #f1f5f9; padding: 2px 5px; border-radius: 4px; font-size: 12px; }}
        ul {{ margin: 0; padding-left: 20px; font-size: 13px; }}
        li {{ margin-bottom: 4px; }}
        .text-muted {{ color: #64748b; font-size: 13px; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Webcam Eye-Tracking Bilimsel Analiz Raporu</h1>
            <p>Oluşturulma Zamanı: {now_str} | Akademik Nöropazarlama Araştırma Modülü</p>
        </div>

        <!-- 1. Veri Kalitesi ve Denetim -->
        <div class="card">
            <h2>1. Veri Temizleme ve Kalite Filtreleme (Auditable Quality Filter)</h2>
            <div class="grid-audit">
                <div class="metric-box">
                    <span class="metric-val">{total}</span>
                    <span class="metric-lbl">Toplam Ham Kayıt</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val">{retained}</span>
                    <span class="metric-lbl">Geçerli / Dahil Edilen</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val" style="color: #dc2626;">{ex_calib}</span>
                    <span class="metric-lbl">Elenen: Kalibrasyon &lt; %60</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val" style="color: #dc2626;">{ex_valid}</span>
                    <span class="metric-lbl">Elenen: Geçerli Örnek &lt; %70</span>
                </div>
                <div class="metric-box">
                    <span class="metric-val" style="color: #dc2626;">{ex_manual}</span>
                    <span class="metric-lbl">Elenen: Manuel Geçersiz</span>
                </div>
            </div>
        </div>

        <!-- 2b. Sektör Bazlı Beğeni & Dikkat Karşılaştırması -->
        <div class="card">
            <h2>2b. Sektör Bazlı Beğeni Anketi Karşılaştırması (Kadın vs Erkek, 1–5 Likert)</h2>
            <p class="text-muted">Öz-bildirim anket puanları göz hareketi metriklerinden ayrı raporlanır.</p>
            <table>
                <thead>
                    <tr>
                        <th>Sektör</th>
                        <th>Genel Beğeni Ort.</th>
                        <th>Kadın Beğeni Ort.</th>
                        <th>Erkek Beğeni Ort.</th>
                        <th>Daha Yüksek Beğeni</th>
                        <th>p Değeri</th>
                    </tr>
                </thead>
                <tbody>
                    {pref_sector_rows}
                </tbody>
            </table>
        </div>

        <!-- 2. İstatistiksel Karşılaştırmalar -->
        <div class="card">
            <h2>2. İstatistiksel Çıkarım: Kadın ve Erkek Grupları Karşılaştırması (Independent t-test & Cohen's d)</h2>
            <table>
                <thead>
                    <tr>
                        <th>Göz Takip Metriği</th>
                        <th>Kadın (Ort ± Std)</th>
                        <th>Erkek (Ort ± Std)</th>
                        <th>t Değeri</th>
                        <th>p Değeri</th>
                        <th>Anlamlılık</th>
                        <th>Cohen's d (Etki Büyüklüğü)</th>
                    </tr>
                </thead>
                <tbody>
                    {ttest_rows}
                </tbody>
            </table>
        </div>

        <!-- 3. Tanımlayıcı İstatistikler -->
        <div class="card">
            <h2>3. Genel Tanımlayıcı İstatistikler ve %95 Güven Aralıkları</h2>
            <table>
                <thead>
                    <tr>
                        <th>Metrik</th>
                        <th>Örneklem (N)</th>
                        <th>Ortalama</th>
                        <th>Std</th>
                        <th>Medyan</th>
                        <th>%95 Güven Aralığı</th>
                        <th>Min - Max</th>
                    </tr>
                </thead>
                <tbody>
                    {desc_rows}
                </tbody>
            </table>
        </div>

        <!-- 4. Makine Öğrenimi -->
        <div class="card">
            <h2>4. Makine Öğrenimi ile Dikkat Seviyesi Sınıflandırması</h2>
            <p style="font-size: 13px; color: #475569;">
                <strong>Protokol:</strong> Veri sızıntısını önlemek için katılımcı bazlı GroupKFold çapraz doğrulama uygulanmıştır.
                Hedef etiket katılımcının mikro anket öz-bildiriminden (Düşük: 1-2, Orta: 3, Yüksek: 4-5) türetilmiştir.
                Grup/cinsiyet bilgisi varsayılan olarak model özniteliklerine dahil edilmemiştir.
            </p>
            {ml_cards}
        </div>
    </div>
</body>
</html>
    """

    with open(output_filepath, "w", encoding="utf-8") as f:
        f.write(html_content)

    return output_filepath
