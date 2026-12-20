from dataclasses import dataclass
from app.schemas import GeoLocation


@dataclass(frozen=True)
class FloodZone:
    zone_id: str
    name: str
    polygon: list[tuple[float, float]]  # (lon, lat) closed or open ring
    penalty_multiplier: float = 2.4
    extra_minutes: float = 14.0


@dataclass(frozen=True)
class TrafficCorridor:
    corridor_id: str
    name: str
    bbox: tuple[float, float, float, float]  # (min_lon, min_lat, max_lon, max_lat)
    peak_multiplier: float = 1.45


MUMBAI_FLOOD_ZONES: dict[str, FloodZone] = {
    "hindmata": FloodZone(
        zone_id="hindmata",
        name="Hindmata / Dadar TT",
        polygon=[
            (72.8420, 19.0055),
            (72.8515, 19.0055),
            (72.8515, 19.0145),
            (72.8420, 19.0145),
        ],
        penalty_multiplier=2.5,
        extra_minutes=15.0,
    ),
    "kurla_lbs": FloodZone(
        zone_id="kurla_lbs",
        name="Kurla / LBS Marg",
        polygon=[
            (72.8740, 19.0660),
            (72.8880, 19.0660),
            (72.8880, 19.0790),
            (72.8740, 19.0790),
        ],
        penalty_multiplier=2.4,
        extra_minutes=14.0,
    ),
    "sion": FloodZone(
        zone_id="sion",
        name="Sion Circle / Gandhi Market",
        polygon=[
            (72.8570, 19.0340),
            (72.8680, 19.0340),
            (72.8680, 19.0445),
            (72.8570, 19.0445),
        ],
        penalty_multiplier=2.3,
        extra_minutes=12.0,
    ),
    "milan_subway": FloodZone(
        zone_id="milan_subway",
        name="Milan Subway / Santacruz",
        polygon=[
            (72.8380, 19.0860),
            (72.8470, 19.0860),
            (72.8470, 19.0940),
            (72.8380, 19.0940),
        ],
        penalty_multiplier=2.2,
        extra_minutes=12.0,
    ),
    "andheri_subway": FloodZone(
        zone_id="andheri_subway",
        name="Andheri Subway",
        polygon=[
            (72.8430, 19.1140),
            (72.8525, 19.1140),
            (72.8525, 19.1230),
            (72.8430, 19.1230),
        ],
        penalty_multiplier=2.2,
        extra_minutes=11.0,
    ),
}


MUMBAI_CORRIDORS: dict[str, TrafficCorridor] = {
    "weh": TrafficCorridor(
        corridor_id="weh",
        name="Western Express Highway",
        bbox=(72.8350, 19.0400, 72.8650, 19.2200),
        peak_multiplier=1.50,
    ),
    "eeh": TrafficCorridor(
        corridor_id="eeh",
        name="Eastern Express Highway",
        bbox=(72.8580, 19.0200, 72.9500, 19.1800),
        peak_multiplier=1.45,
    ),
    "lbs_marg": TrafficCorridor(
        corridor_id="lbs_marg",
        name="LBS Marg",
        bbox=(72.8700, 19.0600, 72.9450, 19.1700),
        peak_multiplier=1.55,
    ),
    "jvlr": TrafficCorridor(
        corridor_id="jvlr",
        name="Jogeshwari-Vikhroli Link Road (JVLR)",
        bbox=(72.8450, 19.1180, 72.9300, 19.1420),
        peak_multiplier=1.50,
    ),
    "sion_panvel": TrafficCorridor(
        corridor_id="sion_panvel",
        name="Sion-Panvel Expressway",
        bbox=(72.8600, 19.0350, 72.9450, 19.0650),
        peak_multiplier=1.40,
    ),
}


def point_in_polygon(lon: float, lat: float, polygon: list[tuple[float, float]]) -> bool:
    """Ray-casting point-in-polygon check."""
    inside = False
    n = len(polygon)
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        if ((yi > lat) != (yj > lat)) and (
            lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


def route_crosses_polygon(
    points: list[tuple[float, float]],
    polygon: list[tuple[float, float]],
) -> bool:
    """
    Check if any point or interpolated midpoint along a polyline falls inside a polygon.
    """
    if not points:
        return False
    for lon, lat in points:
        if point_in_polygon(lon, lat, polygon):
            return True
    for i in range(len(points) - 1):
        lon1, lat1 = points[i]
        lon2, lat2 = points[i + 1]
        for t in (0.25, 0.5, 0.75):
            if point_in_polygon(lon1 + t * (lon2 - lon1), lat1 + t * (lat2 - lat1), polygon):
                return True
    return False


def corridor_touches_route(points: list[tuple[float, float]], corridor: TrafficCorridor) -> bool:
    """Return True if any route vertex or midpoint falls inside the corridor bbox."""
    min_lon, min_lat, max_lon, max_lat = corridor.bbox
    for lon, lat in points:
        if min_lon <= lon <= max_lon and min_lat <= lat <= max_lat:
            return True
    for i in range(len(points) - 1):
        mlon = (points[i][0] + points[i + 1][0]) / 2.0
        mlat = (points[i][1] + points[i + 1][1]) / 2.0
        if min_lon <= mlon <= max_lon and min_lat <= mlat <= max_lat:
            return True
    return False


def to_lon_lat_pair(loc: GeoLocation) -> tuple[float, float]:
    return (loc.lon, loc.lat)
