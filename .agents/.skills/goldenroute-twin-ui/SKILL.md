---
name: goldenroute-twin-ui
description: The GoldenRoute 3D digital twin of Mumbai: map and deck.gl layers, hospital readiness towers, ambulance trails, scenario panel, compare mode, demo mode, pre-alert view. Use for any work in app_build/frontend. Design decisions go through Impeccable.
---

# GoldenRoute twin UI

Design context lives in `PRODUCT.md` and `DESIGN.md`. If they don't exist yet, run `/impeccable init` first. This skill covers what the screens must do. Impeccable covers how they look.

## Core screen: the twin
- MapLibre GL JS base map of Mumbai, tilted, free tiles, no API key. deck.gl layers on top.
- **Hospital towers** (`ColumnLayer`): height is `P_ready`. A translucent cap above the solid part shows the confidence band, so uncertain hospitals look fuzzy. Hospitals with no live feed get a distinct outline.
- **Ambulances** (`TripsLayer` plus a marker): animated trail along the route. Primary route solid, backup route dashed.
- **Decision point**: a marker on the route where the backup stops being reachable. It moves as the ambulance moves.
- **Flood and traffic zones**: polygon layers, visibly different from each other, toggled by scenarios.
- Selecting a hospital opens a side panel: readiness per requirement, data age, source badge, and one plain sentence explaining the ranking.
- Persistent legend: real vs simulated, live vs cached vs estimated.

## Scenario panel
Buttons that call `POST /scenario`: flood at a named area, peak-hour traffic on a named corridor, hospital failure (lose a specialist or beds), reset. Each shows an immediate visual change and a one-line toast of what changed. Ranking updates must animate, so the audience sees towers rise and fall and the recommendation switch.

## Compare mode
A toggle that runs or replays the same incident two ways, nearest hospital vs GoldenRoute, side by side or as two coloured trails. Show minutes to treatment for each, read from a recorded run in `app_build/.data/runs/`. Label it "simulation, seed N". Never hardcode the numbers.

## Pre-alert view
A hospital-side screen: approaching ambulance with a countdown, case type and severity, the checklist for that case (for example cath lab, CT slot, blood, ventilator) and a readiness ring that fills as departments acknowledge. Update more often as the ambulance gets closer. Show only the minimal fields from the backend skill.

## Demo mode
One button plays a scripted scenario from a fixed seed: incident in Follow mode, flood, reroute moment, backup used, compare mode. It must run offline from the recorded run in Standard 3D mode if the backend is down. Keyboard shortcuts: `Space` to pause/resume, `ArrowRight` to step.

## Navigation, Camera Modes & Realism (M5b)
- **Camera modes (`useCameraMode`)**: `Overview` (`O`), `Follow` (`F`, pitch ~60°, zoom ~17, 150 m look-ahead, exponential easing with 359°→0° wrap, 1.2s fly-to), and `Free-fly` (manual drag switches from Follow to Free-fly and shows `Re-centre`). Honor `prefers-reduced-motion`.
- **Turn-by-turn banner**: Top-center solid panel with maneuver icon, instruction, street, step distance, remaining distance, ETA range, and `"Recommended destination"` + readiness label. `aria-live="polite"`; updates only on `next_step` or reroute changes.
- **Reroute moment**: On `recommendation_changed`, ease out (~1.5 s) unless in `Free-fly` (show `"View"` button instead), show dashed grey old route + animated new route, hold `"Recommended destination changed"` banner for 4 s, then restore camera mode.
- **Realism mode**: Optional `Tile3DLayer` + `Tiles3DLoader` (Google Photorealistic 3D Tiles, default OFF) using `VITE_GOOGLE_MAPS_API_KEY`. Always show required Google attribution and `"Google Photorealistic 3D Tiles (third-party imagery)"`. Never cache or proxy tiles. Automatically fall back to Standard 3D (extruded open-data buildings) if key is missing, offline, tile request fails, or FPS < 30 for 3 s.

## Resilience
- WebSocket reconnects with backoff and requests full state on reconnect.
- Cache the latest snapshot (IndexedDB). A visible indicator shows live, cached or estimated.
- If WebGL is unavailable, show a 2D map with the same ranking list. Never a blank page.

## Performance
- Keep layer data in typed arrays or memoised objects. Update only changed layers.
- Target 60 fps on a mid-range laptop with about 30 hospitals and a handful of ambulances.
- Lazy-load heavy layers. Keep the first paint fast.

## Design workflow with Impeccable
1. `/impeccable shape <screen>` before building it.
2. Build, then `/impeccable critique <screen>` and fix the top findings.
3. `/impeccable audit <screen>` for accessibility and responsiveness, then `/impeccable polish <screen>`.
4. Use `bolder`, `quieter`, `layout`, `typeset`, `animate` to steer. Use `/impeccable live` on the running dev server to try variants of one element.
5. Run `npx impeccable detect app_build/frontend/src` after edits.

## Design constraints specific to this product
- It is a control room for a life-critical task. Clarity beats decoration. Motion explains change; it never entertains.
- Readiness is never red/green only. Pair colour with height, labels or pattern.
- Use plain language: "likely ready", "uncertain", "no live feed". No jargon on the main screen.
- Advisory wording everywhere: "Recommended", not "Go to".
- Text must stay readable on top of the map. Use panels with solid backgrounds, not text floating on tiles.
