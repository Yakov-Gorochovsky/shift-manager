#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "============================================"
echo "  SHIFTCTL — Shift Manager"
echo "============================================"

# ── Backend ──────────────────────────────────────
echo ""
echo "[1/2] Starting backend (FastAPI + SQLite)..."
cd "$SCRIPT_DIR/backend"

if ! command -v python3 &>/dev/null; then
  echo "ERROR: python3 not found. Install Python 3.10+ and try again."
  exit 1
fi

pip3 install -q -r requirements.txt 2>/dev/null \
  || pip3 install -q -r requirements.txt --break-system-packages 2>/dev/null \
  || true

uvicorn main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!
echo "  Backend running at http://localhost:8000 (PID $BACKEND_PID)"

# ── Frontend ─────────────────────────────────────
echo ""
echo "[2/2] Starting frontend (React + Vite)..."
cd "$SCRIPT_DIR/frontend"

if ! command -v node &>/dev/null; then
  echo "ERROR: node not found. Install Node 18+ and try again."
  kill $BACKEND_PID
  exit 1
fi

npm install --silent
npm run dev &
FRONTEND_PID=$!
echo "  Frontend running at http://localhost:5173"

# ── Open browser (optional) ───────────────────────
sleep 2
if command -v xdg-open &>/dev/null; then
  xdg-open http://localhost:5173 2>/dev/null || true
elif command -v open &>/dev/null; then
  open http://localhost:5173 2>/dev/null || true
fi

echo ""
echo "============================================"
echo "  Open http://localhost:5173 in your browser"
echo "  Press Ctrl+C to stop both servers"
echo "============================================"
echo ""

# ── Cleanup on exit ───────────────────────────────
trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM

wait
