import math
from typing import Any


def compute_bearing_deg(
    lon1: float,
    lat1: float,
    lon2: float,
    lat2: float,
) -> float:
    """Compute initial compass bearing in degrees [0, 360) from point 1 to point 2."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dlon = math.radians(lon2 - lon1)
    y = math.sin(dlon) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlon)
    bearing = math.degrees(math.atan2(y, x))
    return round((bearing + 360.0) % 360.0, 1)


def _format_distance(distance_m: float) -> str:
    rounded = max(10, int(round(distance_m / 10.0) * 10))
    if rounded >= 1000:
        return f"{rounded / 1000.0:.1f} km"
    return f"{rounded} m"


def format_maneuver_instruction(step: dict[str, Any]) -> str:
    """
    Generate a concise, human-readable navigation instruction from an OSRM step dict.
    Example: 'Turn left onto LBS Marg in 300 m'.
    """
    maneuver = step.get("maneuver") or {}
    m_type = str(maneuver.get("type") or "continue").lower()
    modifier = str(maneuver.get("modifier") or "").lower().replace("_", " ")
    street = str(step.get("name") or "").strip()
    distance_m = float(step.get("distance") or 0.0)
    dist_str = _format_distance(distance_m)

    if m_type == "depart":
        action = f"Head {modifier}".strip() if modifier else "Depart"
    elif m_type == "arrive":
        return "Arrive at recommended hospital"
    elif m_type == "turn":
        action = f"Turn {modifier}".strip() if modifier else "Turn"
    elif m_type == "fork":
        action = f"Keep {modifier}".strip() if modifier else "Take fork"
    elif m_type == "merge":
        action = f"Merge {modifier}".strip() if modifier else "Merge"
    elif m_type in ("roundabout", "rotary"):
        exit_num = maneuver.get("exit")
        action = f"Take exit {exit_num} at roundabout" if exit_num else "Enter roundabout"
    elif m_type == "new name":
        action = "Continue"
    else:
        action = f"Continue {modifier}".strip() if modifier else "Continue"

    onto = f" onto {street}" if street else ""
    if distance_m > 0:
        return f"{action}{onto} in {dist_str}"
    return f"{action}{onto}"
