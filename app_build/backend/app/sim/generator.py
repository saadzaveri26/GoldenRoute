import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.schemas import (
    BedCounts,
    FeedStatus,
    GeoLocation,
    HospitalState,
    ResourceAvailability,
    SpecialistCounts,
)
from app.sim.mumbai_hospitals import MUMBAI_HOSPITALS, MumbaiHospitalMeta


DEFAULT_TIME = datetime(2026, 12, 20, 10, 30, 0, tzinfo=timezone.utc)


def _hour_load_factor(hour_utc: int) -> float:
    """Return an occupancy load factor (0.0 = quiet, 1.0 = peak) by IST hour."""
    ist_hour = (hour_utc + 5) % 24
    if 18 <= ist_hour <= 23 or 0 <= ist_hour <= 2:
        return 0.85
    if 9 <= ist_hour <= 17:
        return 0.60
    return 0.40


def _pick_feed_status(meta: MumbaiHospitalMeta, rng: random.Random) -> FeedStatus:
    """Assign feed status deterministically, keeping some hospitals at 'none'."""
    if meta["tier"] == "public_general":
        return rng.choices(["none", "manual", "live"], weights=[0.5, 0.35, 0.15])[0]
    if meta["tier"] == "public_tertiary":
        return rng.choices(["live", "manual", "none"], weights=[0.55, 0.30, 0.15])[0]
    return rng.choices(["live", "manual", "none"], weights=[0.80, 0.15, 0.05])[0]


def generate_hospital_states(
    seed: int = 42,
    at_time: datetime | None = None,
) -> list[HospitalState]:
    """Generate deterministic simulated capacity states for real Mumbai hospitals."""
    rng = random.Random(seed)
    now = at_time or DEFAULT_TIME
    load = _hour_load_factor(now.hour)
    states: list[HospitalState] = []

    for meta in MUMBAI_HOSPITALS:
        feed = _pick_feed_status(meta, rng)

        if feed == "live":
            age_minutes = rng.randint(0, 4)
        elif feed == "manual":
            age_minutes = rng.randint(12, 45)
        else:
            age_minutes = rng.randint(90, 240)

        reported_at = now - timedelta(minutes=age_minutes)

        # Public tertiary hospitals tend to be fuller; private tertiary have more buffer
        tier_free_scale = 0.65 if meta["tier"].startswith("public") else 1.0
        free_factor = max(0.1, (1.0 - load * 0.6) * tier_free_scale)

        icu = max(0, int(round(rng.randint(2, 14) * free_factor)))
        ccu = max(0, int(round(rng.randint(1, 8) * free_factor))) if meta["has_cath_lab"] else 0
        nicu = max(0, int(round(rng.randint(0, 6) * free_factor)))
        trauma = max(0, int(round(rng.randint(1, 10) * free_factor)))

        # Specialists on duty
        daytime_boost = 1 if 8 <= ((now.hour + 5) % 24) <= 20 else 0
        neurologist = rng.randint(0, 1 + daytime_boost) if meta["has_ct"] else 0
        cardiologist = rng.randint(1, 2 + daytime_boost) if meta["has_cath_lab"] else rng.randint(0, 1)
        trauma_surgeon = rng.randint(0, 2) if meta["has_ot"] else 0
        obstetrician = rng.randint(0, 2) if meta["tier"] != "specialty" else 0

        # Resources
        ct_ok = meta["has_ct"] and (rng.random() > 0.08)
        cath_ok = meta["has_cath_lab"] and (rng.random() > 0.08)
        ot_ok = meta["has_ot"] and (rng.random() > 0.05)
        blood_units = rng.randint(4, 35) if meta["tier"] != "public_general" else rng.randint(1, 12)
        ventilators = max(0, int(round(rng.randint(2, 12) * free_factor)))

        states.append(
            HospitalState(
                hospital_id=meta["hospital_id"],
                name=meta["name"],
                area=meta["area"],
                tier=meta["tier"],
                location=GeoLocation(lat=meta["lat"], lon=meta["lon"]),
                reported_at=reported_at,
                beds=BedCounts(icu=icu, ccu=ccu, nicu=nicu, trauma=trauma),
                specialists_on_duty=SpecialistCounts(
                    neurologist=neurologist,
                    cardiologist=cardiologist,
                    trauma_surgeon=trauma_surgeon,
                    obstetrician=obstetrician,
                ),
                resources=ResourceAvailability(
                    ct=ct_ok,
                    cath_lab=cath_ok,
                    ot=ot_ok,
                    blood_units=blood_units,
                    ventilators=ventilators,
                ),
                source="real",
                capacity_source="simulated",
                feed=feed,
            )
        )

    return states


def write_hospitals_snapshot(output_path: Path, seed: int = 42) -> Path:
    """Write the deterministic hospital dataset to JSON."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    states = generate_hospital_states(seed=seed)
    payload = {
        "seed": seed,
        "generated_at": DEFAULT_TIME.isoformat(),
        "location_source": "real",
        "capacity_source": "simulated",
        "hospitals": [s.model_dump(mode="json") for s in states],
    }
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return output_path


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parents[4]
    target = repo_root / "app_build" / ".data" / "hospitals.json"
    written = write_hospitals_snapshot(target, seed=42)
    print(f"Wrote {written}")
