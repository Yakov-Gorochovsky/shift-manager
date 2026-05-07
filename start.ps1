# SHIFTCTL startup script for Windows (PowerShell)
# Run with: powershell -ExecutionPolicy Bypass -File start.ps1

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  SHIFTCTL - Shift Manager" -ForegroundColor Cyan
Write-Host "============================================"
Write-Host ""

# ── Check dependencies ────────────────────────
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: python not found. Install Python 3.10+ from https://python.org" -ForegroundColor Red
    exit 1
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: node not found. Install Node 18+ from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# ── Backend ───────────────────────────────────
Write-Host "[1/2] Installing backend dependencies..." -ForegroundColor Yellow
Set-Location "$root\backend"
pip install -q -r requirements.txt

Write-Host "      Starting backend on http://localhost:8000 ..." -ForegroundColor Green
$backend = Start-Process -FilePath "uvicorn" `
    -ArgumentList "main:app", "--host", "127.0.0.1", "--port", "8000" `
    -PassThru -WindowStyle Minimized

# ── Frontend ──────────────────────────────────
Write-Host ""
Write-Host "[2/2] Installing frontend dependencies..." -ForegroundColor Yellow
Set-Location "$root\frontend"
npm install --silent

Write-Host "      Starting frontend on http://localhost:5173 ..." -ForegroundColor Green
$frontend = Start-Process -FilePath "npm" `
    -ArgumentList "run", "dev" `
    -PassThru -WindowStyle Minimized

# ── Open browser ──────────────────────────────
Start-Sleep -Seconds 3
Start-Process "http://localhost:5173"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Open http://localhost:5173 in your browser" -ForegroundColor Cyan
Write-Host "  Press Ctrl+C here to stop both servers." -ForegroundColor Cyan
Write-Host "============================================"
Write-Host ""

try {
    Wait-Process -Id $backend.Id
} finally {
    Write-Host "Stopping servers..." -ForegroundColor Yellow
    Stop-Process -Id $backend.Id -ErrorAction SilentlyContinue
    Stop-Process -Id $frontend.Id -ErrorAction SilentlyContinue
}
