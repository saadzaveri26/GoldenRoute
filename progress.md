# GoldenRoute Progress

## Current Status
- M10 (Live AWS EC2 deployment) complete and verified at `https://56-244-0-152.sslip.io`.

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

### M5b: Navigation-Style 3D Experience & Realism Mode
- [x] Backend: OSRM steps & full geometry, maneuver instruction formatter + tests, enriched `ambulance_position` & `recommendation_changed` WS messages, `docs/schema.md` + `schemas.py`
- [x] Frontend: `useCameraMode` hook (Overview, Follow, Free-fly, exponential easing, 359°→0° wrap, 1.2s fly-to, Re-centre, `F`/`O`/`Space`, `prefers-reduced-motion`)
- [x] Frontend: Turn-by-turn navigation banner (advisory wording, high contrast, step-change updates, `aria-live="polite"`)
- [x] Frontend: Reroute moment animation (1.5s camera ease-out, dashed grey old route, animated new route, 4s banner, Free-fly non-interruption with View button)
- [x] Frontend: Realism mode (`Tile3DLayer` + `Tiles3DLoader`, Google 3D Tiles API key in `.env.example`, spike doc in `docs/`, height alignment, attribution, fallback chain, <30fps performance guard)
- [x] Frontend: Standard 3D mode (extruded OSM/open-data buildings in dark calm style, 60fps)
- [x] Quality & Docs: Impeccable shape/critique/audit/polish reports in `production_artifacts/`, `DESIGN.md`, update `goldenroute-twin-ui/SKILL.md` & `tech_stack.md`, extend Demo mode

### M5c: UI Redesign and Polish
- [x] Before screenshots (1920x1080, 1366x768) in `designs/before/`, critique in `production_artifacts/critique-m5c.md`, shape brief
- [x] P0: Camera framing + Reset view, fix 3D towers/routes/ambulance rendering, dark vector basemap with attribution, fix case-type pre-alert sync + test, fix scenario state & plain-language labels
- [x] P1: Slim top bar, single collapsible Recommendation card (<360px), compact Events strip, Pre-alert drawer (readiness ring, big ETA, severity chip, Esc/x close), slim bottom status strip + Legend popover, merged Demo pill, real/honest Compare panel
- [x] P2: Type scale & pairing, 4.5:1 contrast & subtle elevation, 8px grid, 150-250ms motion + reduced-motion, loading/empty states, responsive 1366x768 & mobile, tab title/favicon/tooltips
- [x] After screenshots in `designs/after/`, `production_artifacts/audit-m5c.md`, `DESIGN.md` update, verify all tests & build, push

### M9: Deployment (AWS EC2 t3.small)
- [x] Runtime dependency audit (Postgres/Redis) & `requirements.txt` cleanup
- [x] `docker-compose.prod.yml`, `app_build/backend/Dockerfile`, `Caddyfile`, `.env.production.example`
- [x] Frontend origin-derived `/api` & `/ws` URLs (no hardcoded localhost in prod)
- [x] `scripts/deploy/prepare_osrm.sh`, `server_setup.sh`, `deploy.sh`, `smoke_test.sh`
- [x] `docs/deployment.md` runbook (AWS Console, DuckDNS/sslip.io, Budgets, troubleshooting, teardown)
- [x] Local verification (Docker Compose / tests / frontend build), update `tech_stack.md` & `progress.md`, push

### M10: Live Deployment (AWS EC2 ap-south-1)
- [x] Step 1: Pre-flight checks (IAM identity, `ap-south-1`, existing `Project=GoldenRoute` resources, local tools, `.env.production`, OSRM data)
- [x] Step 2: Print plan and wait for user `"approve"`
- [x] Step 3: Create key pair, security group, `t3.small` EC2 (IMDSv2, encrypted 20 GB gp3), Elastic IP, `sslip.io` domain, AWS Budget, and `deploy/aws-state.json`
- [x] Step 4: Server setup and deploy (`server_setup.sh` + `deploy.sh`)
- [x] Step 5: Verify (`smoke_test.sh`, `docker stats`, `free -m`, `df -h`, `wss://`, closed DB/OSRM ports, browser check)
- [x] Step 6: Create `aws_teardown.sh`, `update_ssh_ip.sh`, `aws_stop.sh`, `aws_start.sh` + final report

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
- M5b: Added OSRM steps & maneuver instruction formatter (`routing/instructions.py`), enriched WS `ambulance_position` & `recommendation_changed`, `useCameraMode`, `CameraModeSwitcher`, `TurnByTurnBanner`, Reroute Moment animation, Standard 3D extruded buildings, Realism mode (`Tile3DLayer` + `Tiles3DLoader` with fallback & <30fps guard), `DESIGN.md`, spike/critique/audit docs; 25/25 backend tests and `npm run build` pass.
- M5c: Redesigned UI with CARTO Dark Matter vector basemap, fixed 3D tower confidence-spire rendering & dashed backup routes (`@deck.gl/extensions`), unified `caseConfig.ts` & scenario `clear` endpoint, `RecommendationCard`, `EventsStrip`, `PreAlertCard` drawer with readiness ring, `TwinLegend` popover, merged `DemoBar`, `Plus Jakarta Sans` + `JetBrains Mono`, before/after screenshots & critique/audit reports; 27/27 backend tests and `npm run build` pass.
- M9: Added single-server AWS EC2 (`t3.small`) deployment stack (`docker-compose.prod.yml`, `app_build/backend/Dockerfile`, `Caddyfile`, `.env.production.example`), origin-derived prod API/WS URLs, `scripts/deploy/{prepare_osrm,server_setup,deploy,smoke_test}.sh`, and `docs/deployment.md`; omitted Postgres to save RAM; 27/27 backend tests, `npm run build`, and `docker compose config` pass.
- M10: Provisioned AWS EC2 `t3.small` (`i-0ed75f8c8667fe66f`), encrypted 20 GB `gp3`, Elastic IP (`56.244.0.152`), `goldenroute-sg`, `goldenroute-key`, and `goldenroute-monthly` budget ($25, 80% alert); deployed via `deploy.ps1` to `https://56-244-0-152.sslip.io`; verified HTTPS, `wss://`, real OSRM routing, `~282 MiB` total container RAM, closed internal ports, and added `aws_teardown.sh`/`update_ssh_ip.sh`/`aws_stop.sh`/`aws_start.sh`.
