from datetime import datetime, timedelta, timezone

from app.engine.backup import select_primary_and_backup
from app.engine.ranking import rank_hospitals
from app.engine.readiness import compute_readiness
from app.schemas import (
    BedCounts,
    GeoLocation,
    HospitalState,
    ResourceAvailability,
    SpecialistCounts,
)
from app.sim.generator import generate_hospital_states


NOW = datetime(2026, 12, 20, 10, 30, 0, tzinfo=timezone.utc)


def _make_hospital(
    hospital_id: str,
    lat: float,
    lon: float,
    reported_at: datetime = NOW,
    feed: str = "live",
    icu: int = 5,
    ccu: int = 4,
    nicu: int = 3,
    trauma: int = 4,
    neurologist: int = 1,
    cardiologist: int = 1,
    trauma_surgeon: int = 1,
    obstetrician: int = 1,
    ct: bool = True,
    cath_lab: bool = True,
    ot: bool = True,
    blood_units: int = 10,
) -> HospitalState:
    return HospitalState(
        hospital_id=hospital_id,
        name=f"Hospital {hospital_id}",
        area="Parel",
        tier="private_tertiary",
        location=GeoLocation(lat=lat, lon=lon),
        reported_at=reported_at,
        beds=BedCounts(icu=icu, ccu=ccu, nicu=nicu, trauma=trauma),
        specialists_on_duty=SpecialistCounts(
            neurologist=neurologist,
            cardiologist=cardiologist,
            trauma_surgeon=trauma_surgeon,
            obstetrician=obstetrician,
        ),
        resources=ResourceAvailability(
            ct=ct,
            cath_lab=cath_lab,
            ot=ot,
            blood_units=blood_units,
            ventilators=5,
        ),
        source="real",
        capacity_source="simulated",
        feed=feed,  # type: ignore[arg-type]
    )


def test_fresh_full_availability_gives_high_p_ready_and_narrow_band():
    hosp = _make_hospital("fresh", 19.01, 72.84, reported_at=NOW, feed="live")
    res = compute_readiness(hosp, "stroke", NOW)
    assert res.p_ready >= 0.99
    assert res.band_width <= 0.10
    assert res.status_label == "likely ready"


def test_old_report_drifts_to_prior_and_widens_band():
    fresh = _make_hospital("h1", 19.01, 72.84, reported_at=NOW, feed="live")
    old = _make_hospital("h1", 19.01, 72.84, reported_at=NOW - timedelta(minutes=60), feed="manual")

    res_fresh = compute_readiness(fresh, "stroke", NOW)
    res_old = compute_readiness(old, "stroke", NOW)

    assert res_old.p_ready < res_fresh.p_ready
    assert res_old.band_width > res_fresh.band_width
    assert res_old.trust_weight < res_fresh.trust_weight


def test_no_feed_uses_prior_with_widest_band_and_stays_in_ranking():
    live_h = _make_hospital("live_h", 19.01, 72.84, reported_at=NOW, feed="live")
    no_feed_h = _make_hospital("no_feed_h", 19.02, 72.85, reported_at=NOW, feed="none")

    res_live = compute_readiness(live_h, "cardiac", NOW)
    res_none = compute_readiness(no_feed_h, "cardiac", NOW)

    assert res_none.trust_weight == 0.0
    assert res_none.status_label == "no live feed"
    assert res_none.band_width > res_live.band_width

    etas = {"live_h": (10.0, 14.0), "no_feed_h": (12.0, 16.0)}
    ranked = rank_hospitals([live_h, no_feed_h], "cardiac", etas, NOW)
    ids = [item.hospital.hospital_id for item in ranked]
    assert "no_feed_h" in ids


def test_nearer_low_readiness_loses_to_farther_high_readiness():
    # Nearer hospital (8 min ETA) is missing cardiologist & CCU bed -> P_ready ~ 0
    near_unready = _make_hospital(
        "near_unready",
        19.01,
        72.84,
        reported_at=NOW,
        feed="live",
        ccu=0,
        cardiologist=0,
    )
    # Farther hospital (18 min ETA) has everything ready -> P_ready ~ 1
    far_ready = _make_hospital(
        "far_ready",
        19.10,
        72.86,
        reported_at=NOW,
        feed="live",
    )

    etas = {"near_unready": (7.0, 9.0), "far_ready": (16.0, 20.0)}
    ranked = rank_hospitals([near_unready, far_ready], "cardiac", etas, NOW)

    assert ranked[0].hospital.hospital_id == "far_ready"
    assert ranked[0].expected_minutes < ranked[1].expected_minutes
    assert "further" in ranked[0].explanation.lower()


def test_backup_is_never_primary():
    h1 = _make_hospital("h1", 19.01, 72.84, reported_at=NOW, feed="live")
    h2 = _make_hospital("h2", 19.04, 72.85, reported_at=NOW, feed="live")
    h3 = _make_hospital("h3", 19.08, 72.86, reported_at=NOW, feed="live")

    etas = {"h1": (8.0, 10.0), "h2": (12.0, 14.0), "h3": (15.0, 18.0)}
    ranked = rank_hospitals([h1, h2, h3], "trauma", etas, NOW)
    origin = GeoLocation(lat=18.98, lon=72.83)
    selection = select_primary_and_backup(ranked, origin)

    assert selection.backup is not None
    assert selection.backup.hospital.hospital_id != selection.primary.hospital.hospital_id
    assert selection.decision_point is not None
    assert 0.15 <= selection.decision_point.progress <= 0.85


def test_same_seed_produces_same_ranking():
    states_a = generate_hospital_states(seed=42, at_time=NOW)
    states_b = generate_hospital_states(seed=42, at_time=NOW)

    etas = {h.hospital_id: (10.0 + i * 0.5, 14.0 + i * 0.5) for i, h in enumerate(states_a)}
    ranked_a = rank_hospitals(states_a, "stroke", etas, NOW)
    ranked_b = rank_hospitals(states_b, "stroke", etas, NOW)

    assert [r.hospital.hospital_id for r in ranked_a] == [r.hospital.hospital_id for r in ranked_b]
    assert [r.expected_minutes for r in ranked_a] == [r.expected_minutes for r in ranked_b]
