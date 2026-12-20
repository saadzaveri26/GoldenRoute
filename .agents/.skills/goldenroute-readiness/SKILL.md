---
name: goldenroute-readiness
description: How GoldenRoute scores hospital readiness, handles stale or missing data, ranks hospitals by expected time to care, and picks a backup. Use when writing or changing the matching engine, its tests, or anything that displays a readiness score.
---

# GoldenRoute readiness engine

## Idea
Readiness is the probability that a hospital can treat this patient at the moment the ambulance arrives. It is not a bed count, and it is not distance.

## Inputs per hospital
- Last reported state: beds by ward type, specialists on duty, resources (CT, cath lab, OT, blood units, ventilators, NICU)
- `reported_at`: age of that report
- `source`: `real` or `simulated`
- Prior: typical availability for this hospital at this hour and weekday (learned from simulated history, or a rule-based default)
- Case type: `stroke`, `cardiac`, `trauma`, `obstetric`
- Route ETA with a low and high estimate

## Requirements per case type
| Case | Needs |
|---|---|
| stroke | CT available, neurologist on duty, stroke or ICU bed |
| cardiac | cath lab, cardiologist on duty, CCU bed |
| trauma | trauma team, OT available, blood units, ICU bed |
| obstetric | obstetrician, OT, blood units, NICU bed |

Keep this table in one config file so a new city or case type does not touch the logic.

## Maths (MVP)
For each requirement r of the case type:

```
w      = exp(-age_minutes / tau)          # trust in the last report, tau about 20 min, configurable
p_r    = w * observed_r + (1 - w) * prior_r(hour, weekday)
```
`observed_r` is 1 if the requirement was reported available, else 0.

```
P_ready = product of p_r over all requirements   # independence assumed for the MVP, say so in docs
```

Confidence band: the band around `P_ready` widens as `w` falls. A hospital with no feed at all uses `w = 0`, so it is scored from the prior with the widest band. Show the band in the UI.

## Ranking: expected time to care
Rank by expected minutes to definitive care, not by `P_ready` alone:

```
E[T] = ETA + (1 - P_ready) * bounce_penalty
bounce_penalty = handover_minutes + ETA from this hospital to the best alternative
```

Lower is better. This is why a farther hospital can beat a nearer one, and the UI should be able to explain it in one sentence ("12 min further, but 90% likely to be ready vs 40%").

## Backup hospital
- Choose the best E[T] among the remaining hospitals, with a preference for ones whose route shares the first part of the primary route.
- Compute the decision point: the last position on the route from which the backup is still reachable without a U-turn penalty. The UI marks it.
- Re-rank on every state change and every few seconds while the ambulance moves. Flag a recommendation change loudly, never silently.

## Training the prior (optional, after the engine works)
Train a small gradient-boosted model on simulated history to predict availability by hospital, hour, weekday and rain flag. Label it `simulated` everywhere. The engine must still work with the rule-based prior if the model file is missing.

## Tests that must exist
- Fresh full-availability report gives `P_ready` near 1 and a narrow band
- Old report drifts to the prior and widens the band
- No feed gives the prior and the widest band, and the hospital still appears in the ranking
- A nearer hospital with low `P_ready` loses to a farther one with high `P_ready` when the numbers say so
- The backup is never the primary
- Same seed produces the same ranking
