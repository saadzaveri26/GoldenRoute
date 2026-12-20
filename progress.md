# GoldenRoute Progress

## Current Status
- All milestones M1–M8 complete and verified. Ready for Singularity 2.0 demo.

## Milestones

### M1: Data
- [x] Real hospital list (OSM / BMC) in `app_build/.data`
- [x] Simulated bed and specialist feed to the documented schema
- [x] Seeded generator

### M2: Readiness Engine
- [x] Score, confidence band, expected time to care
- [x] Primary and backup selection
- [x] Unit tests for readiness maths

### M3: Routing
- [x] OSRM running locally
- [x] ETA with time-of-day and flood adjustment
- [x] Route cache

### M4: Live Layer
- [x] WebSocket state stream
- [x] Ambulance simulation

### M5: 3D Twin
- [x] Map, hospital towers, ambulance trails, flood zones

### M6: Scenario Panel & Compare Mode
- [x] Scenario panel (flood, traffic, hospital failure, reset)
- [x] Compare mode (nearest vs readiness)

### M7: Pre-Alert & Resilience
- [x] Pre-alert card
- [x] Privacy fields (DPDP-aligned minimal payload)
- [x] Offline snapshot indicator

### M8: Demo Mode & Polish
- [x] Demo mode with a scripted scenario
- [x] Recorded runs for the numbers (`app_build/.data/runs/`)
- [x] Final polish and audit

## Changelog
- Initialized `production_artifacts/tech_stack.md` and `progress.md`.
- Scaffolded `app_build/backend` (FastAPI `/health`) and `app_build/frontend` (Vite + React + TS + Tailwind + full-screen MapLibre Mumbai map), plus `.env.example` and `.gitignore`.
- Verified both apps start and respond (`200 OK`); `npm run build` passes.
- Completed `/impeccable init` and wrote `PRODUCT.md` with recommended defaults.
- M1: Added `schemas.py`, `docs/schema.md`, 24 real Mumbai hospitals, deterministic seeded generator, `app_build/.data/hospitals.json`, and 4 passing unit tests. Next: M2 (Readiness Engine).
- M2: Added `engine/config.py`, `engine/readiness.py`, `engine/ranking.py`, `engine/backup.py`, and 6 passing readiness unit tests (10/10 total). Next: M3 (Routing).
- M3: Added `routing/zones.py`, `routing/client.py` (OSRM + deterministic fallback, time-of-day/flood/traffic adjustments, ETA cache), `scripts/docker-compose.osrm.yml`, `docs/osrm_setup.md`, and 5 passing routing tests (15/15 total). Next: M4 (Live Layer).
- M4: Added `SimulationManager` (`sim/state.py`), REST routes (`GET /hospitals`, `POST /incident`, `POST /scenario`, `GET /snapshot`, `GET /runs/{seed}`), WebSocket `/ws`, strict `PreAlertPayload`, and 5 passing live-layer tests (20/20 total). Next: M5 (3D Twin).
- M5: Added deck.gl 3D twin (`MumbaiTwinMap.tsx` with `ColumnLayer` readiness towers + confidence caps, `no-feed` rings, `PathLayer` primary/backup routes, decision-point & ambulance markers, `PolygonLayer` flood/traffic zones, WebGL 2D fallback), `HospitalDetailPanel.tsx`, `TwinLegend.tsx`, `useGoldenRouteLive.ts` + `snapshotCache.ts`; `npm run build` passes. Next: M6 (Scenario Panel & Compare Mode).
- M6: Added `ScenarioPanel.tsx` (flood, traffic, hospital failure, reset), `ComparePanel.tsx` (`GET /runs/{seed}` labelled `Simulation, seed 42`), recorded `app_build/.data/runs/42.json`; `npm run build` passes. Next: M7 (Pre-Alert & Resilience).
- M7: Added `PreAlertCard.tsx` (minimal DPDP-aligned fields, live ETA countdown, department acknowledgment checklist, readiness bar) and snapshot timestamp indicator in `TwinLegend.tsx`; `npm run build` passes. Next: M8 (Demo Mode & Polish).
- M8: Added offline-capable scripted Demo Mode (`demoScript.ts`, `DemoBar.tsx`, `Space`/`ArrowRight` shortcuts), `production_artifacts/README.md`, and verified all 20 backend tests, frontend build, and both live servers.
