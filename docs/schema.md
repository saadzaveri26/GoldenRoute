# GoldenRoute Data Schema

This document is kept in sync with [`app_build/backend/app/schemas.py`](../app_build/backend/app/schemas.py).

## Hospital State (`HospitalState`)

```json
{
  "hospital_id": "string",
  "name": "string",
  "area": "string",
  "tier": "public_tertiary | private_tertiary | public_general | specialty",
  "location": {"lat": 0.0, "lon": 0.0},
  "reported_at": "ISO-8601",
  "beds": {"icu": 0, "ccu": 0, "nicu": 0, "trauma": 0},
  "specialists_on_duty": {
    "neurologist": 0,
    "cardiologist": 0,
    "trauma_surgeon": 0,
    "obstetrician": 0
  },
  "resources": {
    "ct": true,
    "cath_lab": true,
    "ot": true,
    "blood_units": 0,
    "ventilators": 0
  },
  "source": "real | simulated",
  "capacity_source": "real | simulated",
  "feed": "live | manual | none"
}
```

### Field Notes
- **`source`**: `"real"` when the hospital name and coordinates come from real Mumbai OSM/BMC records; `"simulated"` for synthetic test facilities.
- **`capacity_source`**: Always `"simulated"` unless a live hospital feed integration is connected. Never present simulated capacity numbers as real-world measurements.
- **`feed`**:
  - `"live"`: automated telemetry feed (simulated in MVP).
  - `"manual"`: periodic manual ward entry (may be stale).
  - `"none"`: no live feed available; readiness engine falls back to the time-of-day prior with a wide confidence band.
