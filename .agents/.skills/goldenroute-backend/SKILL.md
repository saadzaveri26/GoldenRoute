---
name: goldenroute-backend
description: Backend conventions for GoldenRoute: FastAPI layout, REST and WebSocket contracts, simulated hospital feed schema, OSRM routing, scenario events, privacy fields. Use for any work in app_build/backend or app_build/.data.
---

# GoldenRoute backend

## Layout
```
app_build/backend/
  app/main.py            FastAPI app, routers, CORS
  app/engine/            readiness.py, ranking.py, backup.py (see goldenroute-readiness)
  app/sim/               seeded simulator: hospitals, ambulances, scenarios
  app/routing/           OSRM client, ETA adjustment, cache
  app/api/               REST routes and WebSocket hub
  app/schemas.py         Pydantic models, the single source of the data contract
  tests/
app_build/.data/
  hospitals.json         real locations (OSM / BMC) plus simulated capacity fields
  runs/                  recorded simulation runs, one folder per seed
```

## Data schema (hospital state)
```json
{
  "hospital_id": "string",
  "name": "string",
  "location": {"lat": 0.0, "lon": 0.0},
  "reported_at": "ISO-8601",
  "beds": {"icu": 0, "ccu": 0, "nicu": 0, "trauma": 0},
  "specialists_on_duty": {"neurologist": 0, "cardiologist": 0, "trauma_surgeon": 0, "obstetrician": 0},
  "resources": {"ct": true, "cath_lab": true, "ot": true, "blood_units": 0, "ventilators": 0},
  "source": "real | simulated",
  "feed": "live | manual | none"
}
```
Locations and names are real where `source` says so. Capacity fields are simulated unless a real feed exists. Document the schema in `docs/schema.md` and keep it in step with `schemas.py`.

## REST
- `POST /incident` body: `case_type`, `severity`, `location`, optional vitals summary. Returns ranked hospitals with `p_ready`, band, `eta_low/high`, `expected_minutes`, primary and backup.
- `GET /hospitals` current state and readiness for the case type in the query.
- `POST /scenario` body: `{type: "flood" | "traffic" | "hospital_failure" | "reset", params}`. Applies an event to the simulator.
- `GET /runs/{seed}` recorded results for compare mode.

## WebSocket `/ws`
Server pushes JSON messages with a `type` field:
- `hospital_update`: one hospital's new state and readiness
- `ambulance_position`: id, position, speed, current route, primary and backup
- `recommendation_changed`: ambulance id, old primary, new primary, reason string
- `scenario_applied`: the event and the affected area or hospital
- `pre_alert`: the minimal payload for the receiving hospital

Send full state on connect so a reload recovers. Include `server_time` on every message.

## Routing
- Run OSRM locally in Docker on a Mumbai OSM extract. Do not rely on the public demo server for the demo.
- ETA = OSRM duration times a time-of-day factor (peak windows on the Western and Eastern Express Highways, LBS Marg, JVLR, Sion-Panvel), returned as a low and high range.
- Flood zones (for example Hindmata, parts of Kurla) are polygons. A route crossing an active one is penalised heavily or re-requested with those edges avoided.
- Cache ETAs by origin, destination and time bucket. Routing calls must not block the ranking loop.

## Pre-alert payload (privacy)
Only `case_type`, `severity`, vitals summary, `eta`, `ambulance_id`. Nothing else. Add a test that fails if any other key appears. No personal identifiers in logs.

## Offline behaviour
Expose `GET /snapshot` returning a compact hospital-state and road-penalty snapshot with a version. The frontend caches it and shows freshness: live, cached or estimated.

## Simulator
- Seeded random generator, one seed per run, stored with the output.
- Hospital availability follows hour-of-day patterns and drifts over time. Some hospitals have `feed: "none"` on purpose.
- Scenarios are explicit events, so a demo can be scripted.
- Record, for each run, the nearest-hospital outcome and the readiness-based outcome for the same incidents. This is where every number in the deck comes from.
