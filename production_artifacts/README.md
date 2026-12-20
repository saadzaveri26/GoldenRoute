# GoldenRoute — Mumbai 3D Golden-Hour Ambulance Routing & Pre-Alert

Built for **Singularity 2.0 (PS-01)**. GoldenRoute ranks Mumbai hospitals by arrival readiness probability (`P_ready`) and expected time to definitive care (`E[T]`), rather than distance alone, inside an interactive 3D digital twin.

## Quick Start

### 1. Backend (`app_build/backend`)
```bash
cd app_build/backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Health check: `GET http://127.0.0.1:8000/health`

### 2. Frontend (`app_build/frontend`)
```bash
cd app_build/frontend
npm install
npm run dev -- --port 5173
```
Open `http://localhost:5173/`

### 3. Tests & Build
```bash
# Backend unit tests (20 tests across M1-M4)
cd app_build/backend
python -m pytest -v

# Frontend typecheck & production build
cd app_build/frontend
npm run build
```

## Key Features
- **3D Digital Twin**: MapLibre GL JS + deck.gl (`ColumnLayer` readiness towers with translucent confidence caps, `no-feed` outline rings, primary/backup `PathLayer` routes, decision-point marker, and flood/traffic `PolygonLayer`s).
- **Live Scenario Panel**: Trigger Hindmata/Kurla floods, Western Express Highway peak traffic, primary hospital failure, or reset (`seed 42`).
- **Compare Mode**: Side-by-side Nearest vs GoldenRoute outcomes from recorded `app_build/.data/runs/42.json` (`Simulation, seed 42`).
- **Hospital Pre-Alert**: DPDP-minimized payload (`case_type`, `severity`, `vitals_summary`, `eta`, `ambulance_id`) with live countdown and interactive department readiness checklist.
- **Demo Mode**: One-button scripted walkthrough (online or offline fallback) with `Space` (pause/resume) and `ArrowRight` (step).
