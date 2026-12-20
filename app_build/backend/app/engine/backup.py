import math
from dataclasses import dataclass

from app.engine.ranking import RankedHospital
from app.schemas import GeoLocation


@dataclass(frozen=True)
class DecisionPoint:
    location: GeoLocation
    progress: float
    note: str


@dataclass(frozen=True)
class PrimaryBackupSelection:
    primary: RankedHospital
    backup: RankedHospital | None
    decision_point: DecisionPoint | None


def _route_alignment(origin: GeoLocation, a: GeoLocation, b: GeoLocation) -> float:
    """
    Cosine similarity in [-1, 1] between (origin -> a) and (origin -> b).
    Used to prefer backup hospitals that share the initial corridor.
    """
    ax, ay = a.lon - origin.lon, a.lat - origin.lat
    bx, by = b.lon - origin.lon, b.lat - origin.lat
    norm_a = math.hypot(ax, ay)
    norm_b = math.hypot(bx, by)
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return (ax * bx + ay * by) / (norm_a * norm_b)


def select_primary_and_backup(
    ranked: list[RankedHospital],
    origin: GeoLocation,
    alignment_bonus_minutes: float = 3.0,
) -> PrimaryBackupSelection:
    """
    Select primary (best E[T]) and backup (never the primary), preferring
    a backup whose corridor aligns with the first part of the primary route,
    plus the decision point along the primary corridor.
    """
    if not ranked:
        raise ValueError("Cannot select primary hospital from empty ranking")

    primary = ranked[0]
    candidates = [item for item in ranked[1:] if item.hospital.hospital_id != primary.hospital.hospital_id]
    if not candidates:
        return PrimaryBackupSelection(primary=primary, backup=None, decision_point=None)

    def backup_score(candidate: RankedHospital) -> tuple[float, str]:
        align = _route_alignment(origin, primary.hospital.location, candidate.hospital.location)
        # Reward forward alignment (align > 0), penalize opposite direction
        adjusted = candidate.expected_minutes - alignment_bonus_minutes * align
        return (adjusted, candidate.hospital.hospital_id)

    backup = min(candidates, key=backup_score)

    # Project backup onto origin -> primary vector to find the last no-U-turn split point
    px = primary.hospital.location.lon - origin.lon
    py = primary.hospital.location.lat - origin.lat
    bx = backup.hospital.location.lon - origin.lon
    by = backup.hospital.location.lat - origin.lat
    denom = px * px + py * py
    if denom > 0.0:
        proj = (bx * px + by * py) / denom
    else:
        proj = 0.5

    progress = max(0.15, min(0.85, round(proj, 3)))
    dp_lat = round(origin.lat + progress * py, 6)
    dp_lon = round(origin.lon + progress * px, 6)

    decision_point = DecisionPoint(
        location=GeoLocation(lat=dp_lat, lon=dp_lon),
        progress=progress,
        note=f"Last point to divert to {backup.hospital.name} without U-turn penalty.",
    )

    return PrimaryBackupSelection(
        primary=primary,
        backup=backup,
        decision_point=decision_point,
    )
