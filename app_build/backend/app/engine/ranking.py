import math
from dataclasses import dataclass
from datetime import datetime

from app.engine.config import DEFAULT_HANDOVER_MINUTES, DEFAULT_TAU_MINUTES
from app.engine.readiness import ReadinessResult, compute_readiness
from app.schemas import GeoLocation, HospitalState


def haversine_km(a: GeoLocation, b: GeoLocation) -> float:
    """Return great-circle distance in kilometers between two coordinates."""
    r = 6371.0
    lat1, lon1 = math.radians(a.lat), math.radians(a.lon)
    lat2, lon2 = math.radians(b.lat), math.radians(b.lon)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(h))


def estimate_transfer_minutes(a: GeoLocation, b: GeoLocation, avg_speed_kmh: float = 24.0) -> float:
    """Estimate inter-hospital transfer minutes using Mumbai urban speed."""
    km = haversine_km(a, b)
    return max(3.0, (km / avg_speed_kmh) * 60.0)


@dataclass(frozen=True)
class RankedHospital:
    hospital: HospitalState
    readiness: ReadinessResult
    eta_low: float
    eta_high: float
    eta_mid: float
    bounce_penalty: float
    expected_minutes: float
    explanation: str


def rank_hospitals(
    hospitals: list[HospitalState],
    case_type: str,
    etas_minutes: dict[str, tuple[float, float]],
    now: datetime,
    tau_minutes: float = DEFAULT_TAU_MINUTES,
    handover_minutes: float = DEFAULT_HANDOVER_MINUTES,
) -> list[RankedHospital]:
    """
    Rank all hospitals by expected time to definitive care E[T]:
      E[T] = ETA_mid + (1 - P_ready) * bounce_penalty
    Lower E[T] is better.
    """
    if not hospitals:
        return []

    readiness_map: dict[str, ReadinessResult] = {
        h.hospital_id: compute_readiness(h, case_type, now, tau_minutes=tau_minutes)
        for h in hospitals
    }
    hospital_by_id = {h.hospital_id: h for h in hospitals}

    # Find nearest hospital by ETA_mid for plain-language comparison
    nearest_id = min(
        (h.hospital_id for h in hospitals),
        key=lambda hid: (
            (etas_minutes[hid][0] + etas_minutes[hid][1]) / 2.0,
            hid,
        ),
    )
    nearest_eta = (etas_minutes[nearest_id][0] + etas_minutes[nearest_id][1]) / 2.0
    nearest_p = readiness_map[nearest_id].p_ready

    ranked: list[RankedHospital] = []
    for h in hospitals:
        hid = h.hospital_id
        eta_low, eta_high = etas_minutes[hid]
        eta_mid = (eta_low + eta_high) / 2.0
        r = readiness_map[hid]

        # Estimate transfer time to best alternative hospital
        alternatives = [other for other in hospitals if other.hospital_id != hid]
        if alternatives:
            best_alt = min(
                alternatives,
                key=lambda alt: (
                    estimate_transfer_minutes(h.location, alt.location)
                    + (1.0 - readiness_map[alt.hospital_id].p_ready) * 20.0
                ),
            )
            alt_eta = estimate_transfer_minutes(h.location, best_alt.location)
        else:
            alt_eta = 12.0

        bounce_penalty = handover_minutes + alt_eta
        expected_minutes = eta_mid + (1.0 - r.p_ready) * bounce_penalty

        pct = int(round(r.p_ready * 100))
        if hid != nearest_id and eta_mid > nearest_eta + 1.0 and r.p_ready > nearest_p + 0.10:
            diff_min = int(round(eta_mid - nearest_eta))
            nearest_pct = int(round(nearest_p * 100))
            explanation = (
                f"Recommended: {diff_min} min further than nearest, "
                f"but {pct}% likely ready vs {nearest_pct}%."
            )
        else:
            explanation = (
                f"Recommended candidate: {pct}% likely ready ({r.status_label}), "
                f"{int(round(eta_mid))} min ETA."
            )

        ranked.append(
            RankedHospital(
                hospital=hospital_by_id[hid],
                readiness=r,
                eta_low=round(eta_low, 2),
                eta_high=round(eta_high, 2),
                eta_mid=round(eta_mid, 2),
                bounce_penalty=round(bounce_penalty, 2),
                expected_minutes=round(expected_minutes, 2),
                explanation=explanation,
            )
        )

    ranked.sort(key=lambda item: (item.expected_minutes, item.hospital.hospital_id))
    return ranked
