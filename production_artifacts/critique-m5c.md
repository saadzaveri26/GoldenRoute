# M5c Impeccable Critique (Before Redesign)

**Inspected captures:**
- [before-1920x1080.png](file:///c:/goldenroute/goldenroute-agents/designs/before/before-1920x1080.png)
- [before-1366x768.png](file:///c:/goldenroute/goldenroute-agents/designs/before/before-1366x768.png)

## Top Findings
1. **Basemap & 3D Layer Visibility (Critical / P0):**
   - The inverted OSM raster basemap looks muddy brown/grey with noisy highway labels and pink roads that compete with the amber primary route and hospital towers.
   - `OVERVIEW_VIEW` (`zoom 11.4`, `lon 72.862`, `lat 19.045`) frames the entire Mumbai Metropolitan Region (Mira-Bhayandar to Navi Mumbai/Panvel) instead of Mumbai island + central/western suburbs (`lat 19.05`, `lon 72.88`, `zoom ~11.8–12.2`, `pitch ~55`, `bearing -20`), making the 3D hospital towers look small.
   - `confidenceCapLayer` (`radius 240` translucent yellow) wraps around `readinessTowerLayer` (`radius 175`) and washes out the inner readiness color; `elevationScale` is too modest for city-scale legibility.
2. **Case-Type & Scenario State Sync (P0):**
   - Switching `caseType` does not re-sync an active incident's pre-alert checklist/severity; `Demo Mode` hardcodes `stroke` and `PreAlertCard` duplicates case requirements locally instead of reading from a unified config.
   - Scenario buttons show raw/abbreviated identifiers (`Peak: WEH`, `Fail Primary Hosp`) and lack a single source of truth for active scenario chips that can be cleared individually with `×`.
3. **Layout, Hierarchy & Chrome Budget (P1):**
   - Top bar mixes primary and secondary actions in one dense pill that wraps awkwardly at `1366x768`.
   - Left rail stacks two separate cards (`Recommended Primary` + `Live Scenarios`) with no collapse toggle.
   - Bottom legend is a long always-visible text strip instead of a slim status strip + `Legend` popover.
   - `PreAlertCard` uses a flat progress bar (`0/3 acknowledged`) instead of a department readiness ring, and severity is colored text rather than a semantic chip.
4. **Typography, Contrast & Responsive Polish (P2):**
   - Overuse of `font-mono` and `uppercase` labels; secondary text (`text-slate-400`) on `bg-slate-900` needs higher contrast (`>= 4.5:1`).
   - Needs `Space Grotesk` / `Inter` + `JetBrains Mono` (tabular numerals only for IDs/metrics), 8 px grid rhythm, 150–250 ms transitions, and mobile/tablet bottom-sheet/drawer responsiveness.
