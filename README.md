# SHIFTCTL — Shift Manager

A local shift scheduling tool for teams with multiple shift types, role-based assignment, fair distribution, and manual override.

---

## Requirements

| Tool | Version |
|------|---------|
| Python | 3.10+ |
| Node.js | 18+ |
| npm | 8+ |

---

## Quick Start

### Windows

**Option A — Double-click** `start.bat`

**Option B — PowerShell** (recommended, handles Ctrl+C cleanly):
```powershell
powershell -ExecutionPolicy Bypass -File start.ps1
```

If you get an execution policy error, run once in an admin PowerShell:
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### macOS / Linux

```bash
chmod +x start.sh
./start.sh
```

Then open **http://localhost:5173** in your browser.  
The script installs all dependencies on first run. Press **Ctrl+C** to stop.

### Manual start (any OS, two terminals)

```bash
# Terminal 1 — Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --port 8000 --reload

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

---

## First-Time Setup (in the UI)

### 1. Config tab
- Set **Schedule Start** and **Schedule End** (the full period to schedule)
- Set **Shift Duration** in hours (e.g. `8`)
- Set **Min Rest Shifts** — how many shift-lengths of rest a person needs between assignments (e.g. `2` = 16h rest for 8h shifts)
- Add **Shift Types** — each type has a name, color, and role requirements (e.g. Kitchen: Chef ×1, Sous Chef ×2)

### 2. People tab
- Add all staff with their roles
- Roles must match exactly what you typed in shift type requirements

### 3. Attendance tab
- For each person working during the schedule period, add an attendance record with their **arrival** and **departure** datetime
- A person is only eligible for a shift if their attendance window fully covers it
- Leave departure empty if they haven't left yet

### 4. Config tab → Generate & Assign Schedule
- This generates all shift slots across the period and runs auto-assignment
- Re-run any time attendance changes to re-compute (manual assignments are preserved)

### 5. Schedule tab
- Week grid view — navigate with ◀ ▶ or click **Today**
- Each cell shows all shift types for that time slot
- Click a shift card to expand — see who's assigned per role, unfilled slots (⚠), warnings
- Click **+ Assign** to manually assign someone
- Click **✕** on an assignment to remove it
- Click **⟳ Re-assign** to re-run auto-assignment while keeping manual assignments

---

## How Assignment Works

1. All shifts are generated chronologically across the period
2. For each shift slot, for each required role:
   - Find people who have that role AND whose attendance covers the full shift AND who have enough rest since their last assignment (globally, across all shift types)
   - Sort by: **fewest total assignments first**, then **longest gap since last shift** (fairness)
   - Assign top N candidates
3. If a slot can't be filled: marked **⚠ Unfilled**, rest of schedule continues
4. Manual assignments skip the rest filter but show a warning badge if violated

---

## Data

All data is stored in `backend/shifts.db` (SQLite). Deleting this file resets everything.

---

## API

The backend exposes a REST API at `http://localhost:8000`. Interactive docs at **http://localhost:8000/docs**.
