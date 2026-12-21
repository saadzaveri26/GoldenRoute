# M5c Impeccable Audit & Polish Report

**Targets:** [App.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/App.tsx), [MumbaiTwinMap.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/MumbaiTwinMap.tsx), [RecommendationCard.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/RecommendationCard.tsx), [EventsStrip.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/EventsStrip.tsx), [PreAlertCard.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/PreAlertCard.tsx), [TwinLegend.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/TwinLegend.tsx), [DemoBar.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/DemoBar.tsx), [ComparePanel.tsx](file:///c:/goldenroute/goldenroute-agents/app_build/frontend/src/components/ComparePanel.tsx)

## Root Causes Resolved
1. **Washed-out 3D hospital towers:** `confidenceCapLayer` (`radius: 240`, translucent yellow) wrapped around `readinessTowerLayer` (`radius: 175`), muddying the inner readiness color. Changed `confidenceCapLayer` to an inner/upper spire (`radius: 110`) and increased `elevationScale` to `3200`, keeping readiness towers crisp and vibrant.
2. **Basemap & framing:** Replaced CSS-inverted OSM raster tiles with CARTO Dark Matter GL vector style (`zoom: 11.9`, `pitch: 55`, `bearing: -20`, centered on `19.045, 72.855`) with offline dark fallback and attribution.
3. **Backup route dashes:** Added `@deck.gl/extensions` `PathStyleExtension` so backup routes render as true dashed sky-blue lines.
4. **Case-type pre-alert sync:** Unified case checklists in `src/data/caseConfig.ts` and re-synced active incidents/pre-alerts when switching `stroke`, `cardiac`, `trauma`, or `obstetric` (verified by `test_m5c_polish.py`).
5. **Non-blocking snapshot cache:** Moved `saveSnapshot(data)` out of the `fetchHospitals` critical path so IndexedDB never blocks initial hospital rendering.

## Accessibility & Responsive Audit
- **Contrast:** Secondary labels use `#cbd5e1` (`text-slate-300`) on `#0f172a` (`bg-slate-900`) (> 4.5:1).
- **Non-color-only readiness:** Paired with tower height, confidence spire, white `no-feed` ring, semantic icons, and text chips (`Likely ready`, `Uncertain`, `No live feed`).
- **Keyboard & Screen Readers:** All controls have `focus:ring-2 focus:ring-amber-400`, tooltips, and `aria-label`s; `PreAlertCard` closes on `Escape`; `RecommendationCard`, `TurnByTurnBanner`, and `PreAlertCard` use `aria-live="polite"`.
- **Reduced Motion:** `prefers-reduced-motion` disables panel entry animations and shortens camera transitions.
- **Viewport Budget & Responsive:** Panels occupy < 35% of `1920x1080`; on `<768px`, the left rail becomes a bottom sheet and `PreAlertCard` becomes a full-screen drawer.
