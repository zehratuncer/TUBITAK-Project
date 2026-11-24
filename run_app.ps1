# Webcam Tabanli Eye-Tracking & Neuromarketing Arastirma Platformu - Baslatma Betigi
$OutputEncoding = [Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "    Webcam Tabanli Eye-Tracking & Neuromarketing Arastirma Platformu   " -ForegroundColor Cyan
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Ortam Kontrolleri
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "[HATA] Python bulunamadi! Lutfen Python 3.10+ yukleyin." -ForegroundColor Red
    Exit 1
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "[HATA] Node.js / npm bulunamadi! Lutfen Node.js yukleyin." -ForegroundColor Red
    Exit 1
}

Write-Host "[OK] Python ve Node.js gereksinimleri dogrulandi." -ForegroundColor Green
Write-Host ""

# 2. Backend Baslatma
Write-Host "[BILGI] Backend servisi baslatiliyor (FastAPI, Port 8000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"

# 3. Frontend Baslatma
Write-Host "[BILGI] Frontend servisi baslatiliyor (Vite + React, Port 5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host ""
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "  Sistem basariyla ayaga kaldirildi!" -ForegroundColor Green
Write-Host ""
Write-Host "  Katilimci Deney Ekrani     : http://localhost:5173" -ForegroundColor White
Write-Host "  Arastirmaci Yonetim Paneli : http://localhost:5173/admin/login" -ForegroundColor White
Write-Host "  FastAPI Swagger Docs       : http://localhost:8000/docs" -ForegroundColor White
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Tarayici aciliyor..." -ForegroundColor Gray
Start-Process "http://localhost:5173"
