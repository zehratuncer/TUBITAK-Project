from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from fastapi.responses import FileResponse, HTMLResponse
from sqlalchemy.orm import Session
from typing import Optional
import os

from backend.database import get_db
from backend.routers.auth_router import get_current_admin
from backend.models import AdminUser
from analysis.run_analysis import run_full_analysis, DEFAULT_OUTPUT_DIR

router = APIRouter(prefix="/api/admin/analysis", tags=["Admin Analysis & ML"])

@router.post("/run")
def trigger_analysis(
    include_gender_ml: bool = Query(False, description="Cinsiyet bilgisini ML modeline deneysel olarak dahil et"),
    db: Session = Depends(get_db),
    current_admin: AdminUser = Depends(get_current_admin)
):
    """
    Triggers complete data cleaning, statistical inference, and ML attention classification pipeline.
    """
    res = run_full_analysis(db=db, include_gender_in_ml=include_gender_ml)
    return res

@router.get("/report/html")
def get_html_report(
    current_admin: AdminUser = Depends(get_current_admin)
):
    """
    Returns the generated HTML analysis report.
    """
    html_path = os.path.join(DEFAULT_OUTPUT_DIR, "analysis_report.html")
    if not os.path.exists(html_path):
        raise HTTPException(status_code=404, detail="Henüz bir analiz raporu oluşturulmamış. Lütfen önce analizi çalıştırın.")
    
    with open(html_path, "r", encoding="utf-8") as f:
        content = f.read()
    return HTMLResponse(content=content)

@router.get("/report/csv/{report_type}")
def download_analysis_csv(
    report_type: str,
    current_admin: AdminUser = Depends(get_current_admin)
):
    """
    Downloads CSV reports: descriptives, ttests, assumptions, ml_evaluation
    """
    valid_files = {
        "descriptives": "statistical_descriptives.csv",
        "ttests": "statistical_ttests_gender.csv",
        "assumptions": "statistical_assumptions.csv",
        "survey_preferences": "statistical_survey_preferences.csv",
        "ml_evaluation": "ml_model_evaluation.csv"
    }
    if report_type not in valid_files:
        raise HTTPException(status_code=400, detail=f"Geçersiz rapor türü. Seçenekler: {list(valid_files.keys())}")
        
    filepath = os.path.join(DEFAULT_OUTPUT_DIR, valid_files[report_type])
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail=f"{report_type} CSV dosyası henüz üretilmemiş.")
        
    return FileResponse(
        filepath,
        media_type="text/csv",
        filename=valid_files[report_type]
    )
