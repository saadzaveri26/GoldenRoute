# GoldenRoute: Agent Instructions

## What this project is
GoldenRoute is a decision-support system for Mumbai ambulances. It ranks hospitals by the probability each one can treat this patient when the ambulance arrives, not by distance. It shows the result in a 3D digital twin of Mumbai where anyone can trigger a flood, a traffic jam or a hospital failure and watch the ranking change.

Built for Singularity 2.0, problem statement PS-01 (Golden-Hour Ambulance Routing & Hospital Pre-Alert). The audience is hackathon judges, so the demo has to be reliable and easy to follow.

## Read this at the start of every session
1. This file
2. `production_artifacts/tech_stack.md`
3. `progress.md` (project root)
4. The skill that matches the task (see Skills below)

Then follow `.agents/workflow/startcycle.md`.

## Folder map
```
.agents/.skills/        project skills (one folder per skill, each with SKILL.md)
.agents/workflow/       startcycle.md
app_build/backend/      FastAPI service, readiness engine, simulator
app_build/frontend/     React + Vite + TypeScript 3D twin and dashboards
app_build/.data/        hospital seed, OSM extract, simulated feeds, seeded run outputs
designs/                mockups and references
docs/                   schema docs, notes, slide text
production_artifacts/   tech_stack.md, Impeccable critique/audit reports, README
scripts/                data prep, seeding, run helpers
progress.md             running log of done / next / blockers
PRODUCT.md, DESIGN.md   written by Impeccable (see UI rules), kept at root
```

## Stack
- Frontend: React, Vite, TypeScript, Tailwind, MapLibre GL JS, deck.gl
- Backend: FastAPI (Python), WebSockets, Redis (live state), PostgreSQL + PostGIS
- Routing: OSRM on OpenStreetMap data, with time-of-day and flood adjustments
- ML: scikit-learn / XGBoost for the readiness prior, trained on simulated history
- Hosting: Vercel (frontend), Render or Railway (backend)

If you add or change a dependency, update `production_artifacts/tech_stack.md` in the same task.

## Rules that do not bend
1. **Advisory only.** Output is a recommendation for trained crews and dispatchers. Copy in the UI and API says "recommended", never "must". Nothing in the system may delay an ambulance or override clinical judgement.
2. **Real vs simulated is always labelled.** Every hospital, bed, specialist and route object carries `source: "real" | "simulated"`. The UI shows a persistent legend. Never present simulated numbers as measurements.
3. **Privacy by minimum.** Patient payloads contain only `case_type`, `severity`, a short vitals summary and ETA. No names, phone numbers or ID numbers anywhere: code, fixtures, logs or screenshots. Follow India's DPDP Act 2023 in spirit.
4. **Degrade, don't disappear.** Stale or missing hospital data widens the confidence band. It never hides the hospital and never crashes the ranking.
5. **No invented metrics.** Any number shown in the UI or docs (minutes saved, bounces avoided) must come from a recorded simulation run in `app_build/.data/runs/`, with its seed.
6. **Deterministic simulation.** Same seed, same scenario. The demo must be repeatable.
7. **Always runnable.** The main branch must start with the documented commands. Do not leave the app broken at the end of a task.
8. **Secrets** live in `.env` files that are gitignored. Never commit keys.

## UI rules (Impeccable)
All UI work goes through Impeccable, installed in this project. Do not hand-roll visual decisions that contradict `DESIGN.md`.
- Once per project: `/impeccable init` (writes `PRODUCT.md`), then `/impeccable document` once there is a visual system (writes `DESIGN.md`).
- New screen or component: `/impeccable shape <target>` to plan, then build, then `/impeccable critique <target>`, then fix the top findings.
- Before calling a UI task done: `/impeccable audit <target>`, then `/impeccable polish <target>`.
- Steering when something looks off: `bolder`, `quieter`, `layout`, `typeset`, `colorize`, `animate`, `adapt`.
- Run `npx impeccable detect app_build/frontend/src` after UI edits. Fix every finding or say why one is waived.
- Save critique and audit reports into `production_artifacts/`.
- Accessibility: never encode readiness with red/green alone. Use shape, height or labels as well.

## Working style
- Small steps. One task per cycle, finished and checked before the next.
- State assumptions in one or two lines instead of asking. Ask only when blocked.
- Prefer boring, well-known libraries. Every dependency must justify itself.
- Write code that a teammate can read in the demo: clear names, short functions, comments only where the reason isn't obvious.
- Update `progress.md` at the end of every task.

## Skills
Located in `.agents/.skills/`. Read the matching one before starting work.
- `goldenroute-readiness`: the readiness score, expected time to care, backup hospital logic, no-live-feed fallback
- `goldenroute-backend`: API, WebSocket messages, simulator, data schema, routing
- `goldenroute-twin-ui`: the 3D twin, layers, scenario panel, compare mode, demo mode

Impeccable itself is installed by `npx impeccable install` and lives where the installer puts it (for Antigravity that is `.agent/skills/impeccable`). Use it through the `/impeccable` commands.
