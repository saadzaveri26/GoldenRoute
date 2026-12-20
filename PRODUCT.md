# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Mumbai ambulance dispatchers and EMS crews making time-critical hospital destination decisions during the golden hour, plus hospital emergency department staff receiving pre-alerts.
- **Demo audience:** Singularity 2.0 (PS-01) hackathon judges evaluating reliability, clarity, and decision-support value under live disruption scenarios.

## Product Purpose

GoldenRoute is a decision-support system for Mumbai ambulances that ranks hospitals by the probability each facility can actually treat the patient upon arrival (`P_ready`), rather than by straight-line or road distance alone. It visualizes live readiness, routing, and disruptions in a 3D digital twin of Mumbai so dispatchers can act on transparent, resilient recommendations.

## Positioning

Unlike distance-based navigation or static hospital directories, GoldenRoute combines travel-time-adjusted arrival readiness, confidence bands for stale or missing feeds, and a live backup hospital with a moving decision point—remaining strictly advisory and deterministic for repeatable demos.

## Operating Context

- **Default viewpoint (inferred/recommended):** Opens in a citywide dispatcher view showing Mumbai's hospital readiness towers and active ambulance routes, with a one-click focus mode for a single active incident and a dedicated hospital-side pre-alert view.
- **Live scenario testing:** Operators and judges can trigger floods, corridor traffic jams, or hospital capability failures and immediately see rankings, routes, and recommendations update.
- **Compare & Demo modes:** Side-by-side or dual-trail comparison (nearest hospital vs. GoldenRoute) and an offline-capable scripted demo mode backed by recorded simulation runs.

## Capabilities and Constraints

- **Priority case types (inferred/recommended):** Golden-hour emergencies including STEMI (cardiac), acute stroke, major trauma, and obstetric emergencies, matched to capabilities such as cath lab, CT slot, trauma OT, blood bank, and ICU/ventilator beds.
- **Advisory only:** All UI copy and API responses use `"recommended"` (never `"must"` or `"go to"`). Nothing delays dispatch or overrides clinical judgement.
- **Real vs. simulated labelling:** Every hospital, bed, specialist, and route carries `source: "real" | "simulated"`, with a persistent legend on screen.
- **Privacy by minimum:** Patient payloads contain only `case_type`, `severity`, a short vitals summary, and ETA—no names, phone numbers, or IDs (aligned with India's DPDP Act 2023 in spirit).
- **Degrade, don't disappear:** Stale or missing hospital feeds widen the confidence band rather than hiding the hospital; cached snapshots and a 2D fallback keep the ranking usable if live feeds or WebGL are unavailable.
- **No invented metrics:** Any outcome numbers (e.g., minutes saved, bounces avoided) must come from recorded simulation runs in `app_build/.data/runs/` with their seed.
- **Deterministic simulation:** Same seed produces the same scenario.

## Brand Commitments

- **Name:** GoldenRoute.
- **Voice:** Calm, clinical control-room clarity—plain language (`"likely ready"`, `"uncertain"`, `"no live feed"`), no jargon on the main screen, and advisory-only wording.

## Evidence on Hand

- Project instructions and rules in `.agents/agents.md` and domain skills in `.agents/.skills/`.
- Real Mumbai hospital dataset, simulated feeds, and recorded simulation runs in `app_build/.data/` are not yet populated (scheduled for M1 and M8); no metrics should be fabricated prior to recorded runs.

## Product Principles

1. **Readiness at arrival beats proximity:** Rank by probability of treatment when the ambulance arrives, not distance now.
2. **Uncertainty is visible, never hidden:** Widen confidence bands and label stale or simulated data instead of dropping hospitals.
3. **Advisory clarity in a life-critical control room:** Plain language and readable panels over decoration.
4. **Minimal patient data by default:** Never collect or display personal identifiers.
5. **Deterministic and resilient:** Work reliably on stage, offline from snapshots, or without WebGL.

## Accessibility & Inclusion

- Never encode readiness with red/green color alone; always pair color with height, shape, pattern, or text labels.
- Keep all map overlays and text on solid, high-contrast panel backgrounds rather than floating directly over map tiles.
