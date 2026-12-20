# M5b Impeccable Critique & Audit Report

**Targets:** `TurnByTurnBanner.tsx`, `CameraModeSwitcher.tsx`, `MumbaiTwinMap.tsx`, `TwinLegend.tsx`, `App.tsx`

## Critique Summary
1. **Visual Hierarchy & Contrast:** Top-center `TurnByTurnBanner` uses solid `#0f172a` (`bg-slate-900`) with `border-slate-700` and high-contrast `#f8fafc` / `#fcd34d` text so instructions never float over map tiles or 3D buildings.
2. **Advisory Wording:** Banner explicitly states `"Recommended destination:"` and `"Recommended destination changed"`; never uses `"Go to"` or `"must"`.
3. **Non-Color-Only Encoding:** Readiness in the banner pairs status labels (`"likely ready"`, `"uncertain"`, `"no live feed"`) with tower height, confidence caps, and white `no-feed` rings on the map.
4. **Motion & Reroute Restraint:** Reroute moment respects `Free-fly` (never hijacks user camera; offers `"View"` button) and `prefers-reduced-motion` (shortens fly-to to 200 ms and reduces pitch swing).

## Accessibility & Performance Audit
- **Keyboard Navigation:** All controls (`CameraModeSwitcher`, `TurnByTurnBanner` `"View"` button, `DemoBar`, `ScenarioPanel`, `PreAlertCard`) are keyboard focusable with `focus:ring-2 focus:ring-amber-400`; shortcuts `F` (Follow), `O` (Overview), `Space` (Pause/Resume Demo), `ArrowRight` (Step Demo) ignore form inputs.
- **Screen Readers:** `TurnByTurnBanner` uses `role="status"` and `aria-live="polite"`, and is memoized on `next_step` / `rerouteEvent` so it does not spam announcements on routine ticks.
- **Performance Guard:** Realism mode monitors frame rate and offers `"Switch to Standard 3D"` if FPS drops below 30 fps for 3 seconds. Standard 3D extruded buildings use a lightweight static `PolygonLayer` for 60 fps offline rendering.
