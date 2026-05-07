@echo off
setlocal

echo ============================================
echo   SHIFTCTL — Shift Manager
echo ============================================
echo.

:: ── Check Python ─────────────────────────────
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: python not found. Install Python 3.10+ from https://python.org and try again.
    pause
    exit /b 1
)

:: ── Check Node ───────────────────────────────
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: node not found. Install Node 18+ from https://nodejs.org and try again.
    pause
    exit /b 1
)

:: ── Backend ───────────────────────────────────
echo [1/2] Installing backend dependencies...
cd /d "%~dp0backend"
pip install -q -r requirements.txt
if errorlevel 1 (
    echo ERROR: pip install failed.
    pause
    exit /b 1
)

echo       Starting backend on http://localhost:8000 ...
start "SHIFTCTL Backend" /min cmd /c "uvicorn main:app --host 127.0.0.1 --port 8000"

:: ── Frontend ──────────────────────────────────
echo.
echo [2/2] Installing frontend dependencies...
cd /d "%~dp0frontend"
call npm install --silent
if errorlevel 1 (
    echo ERROR: npm install failed.
    pause
    exit /b 1
)

echo       Starting frontend on http://localhost:5173 ...
start "SHIFTCTL Frontend" /min cmd /c "npm run dev"

:: ── Open browser ──────────────────────────────
timeout /t 3 /nobreak >nul
start http://localhost:5173

echo.
echo ============================================
echo   Open http://localhost:5173 in your browser
echo   Close the two console windows to stop.
echo ============================================
echo.
pause
