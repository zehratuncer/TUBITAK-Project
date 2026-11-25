@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo =======================================================================
echo     Webcam Tabanli Eye-Tracking ve Neuromarketing Arastirma Platformu
echo =======================================================================
echo.

:: 1. Python ve Node.js Kontrolu
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [HATA] Python bulunamadi! Lutfen Python 3.10+ yukleyin ve PATH'e ekleyin.
    pause
    exit /b 1
)

call npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [HATA] Node.js / npm bulunamadi! Lutfen Node.js yukleyin.
    pause
    exit /b 1
)

echo [OK] Python ve Node.js gereksinimleri dogrulandi.
echo.

:: 2. Backend Bagimlilik Kontrolu & Baslatma
echo [BILGI] Backend servisi baslatiliyor (FastAPI, Port 8000)...
start "Eye-Tracking Backend (FastAPI)" /d "%~dp0" cmd /k "python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

:: 3. Frontend Baslatma
echo [BILGI] Frontend servisi baslatiliyor (Vite + React, Port 5173)...
start "Eye-Tracking Frontend (Vite)" /d "%~dp0frontend" cmd /k "npm run dev"

echo.
echo =======================================================================
echo   Sistem basariyla ayaga kaldirildi!
echo.
echo   Katilimci Deney Ekrani  : http://localhost:5173
echo   Arastirmaci Yonetim Paneli : http://localhost:5173/admin/login
echo   FastAPI Swagger Docs       : http://localhost:8000/docs
echo =======================================================================
echo.
echo Pencereleri kapatmak sistemi durduracaktir.
pause
