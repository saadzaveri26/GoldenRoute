---
name: GoldenRoute
description: Calm, high-contrast control-room design system for Mumbai golden-hour ambulance routing.
colors:
  canvas-night: "#020617"
  panel-surface: "#0f172a"
  panel-inset: "#020617"
  border-subtle: "#334155"
  text-primary: "#f8fafc"
  text-muted: "#94a3b8"
  amber-signal: "#f59e0b"
  emerald-ready: "#10b981"
  sky-backup: "#38bdf8"
  rose-alert: "#f43f5e"
typography:
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.2
rounded:
  sm: "4px"
  md: "8px"
spacing:
  sm: "8px"
  md: "16px"
---

# Design System: GoldenRoute

## Overview
**Creative North Star: "The Clinical Night Dispatch"**
GoldenRoute is a life-critical emergency dispatch and navigation surface. Calm, solid dark surfaces (`#0f172a` over `#020617`) keep visual noise low so 3D readiness towers, ambulance routes, and flood polygons carry the cognitive load. Motion explains state transitions—camera follow, route switches, and tower height changes—without decorative flourish.

**Key Characteristics:**
- Solid panel backgrounds (`bg-slate-900`) over map and 3D tiles; never float raw text directly over tiles.
- Non-color-only readiness encoding: pair color with tower height, translucent confidence caps, white no-feed rings, and explicit text labels (`"likely ready"`, `"uncertain"`, `"no live feed"`).
- Advisory-only copy (`"Recommended destination"`, never `"Go to"` or `"must"`).

## Colors
- **Canvas Night (`#020617`)**: App shell and inset metric cells.
- **Panel Surface (`#0f172a`)**: Solid control panels, navigation banner, and detail cards with `1px solid #334155`.
- **Amber Signal (`#f59e0b`)**: Primary recommended hospital, active ambulance, and primary route.
- **Sky Backup (`#38bdf8`)**: Backup hospital, decision point, and flood-zone polygons.
- **Emerald Ready (`#10b981`)**: High readiness (`>= 70%`) and live/acknowledged states.
- **Rose Alert (`#f43f5e`)**: Low readiness (`< 40%`) and hospital-failure actions.

## Typography
- **UI Sans**: Crisp geometric sans for hospital names, navigation instructions, and controls.
- **Tabular Monospace**: Used strictly for measurements—ETAs, `E[T]`, percentages, distances, and seeds.

## Layout
Full-bleed 100vw × 100vh 3D canvas with floating, solid-backed HUD zones:
- Top-center: Turn-by-turn navigation banner (when an ambulance is active).
- Top-bar: Identity on the left; Case Type, Dispatch, Camera/Realism switcher, Demo, Compare, and Pre-Alert controls on the right.
- Left rail: Recommended Primary summary + Live Scenarios + Toast.
- Right rail: Pre-Alert, Compare Mode, or Selected Hospital detail panel.
- Bottom bar: Persistent Real-vs-Simulated / Freshness legend + Demo bar.

## Do's and Don'ts
- **Do** keep `aria-live="polite"` on the turn-by-turn banner and visible focus rings on every button/select.
- **Do** respect `prefers-reduced-motion` by shortening camera fly-to and disabling swing transitions.
- **Don't** encode readiness with red/green alone or hide hospitals with missing feeds.
