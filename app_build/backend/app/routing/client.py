import os
from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime
from typing import Any

import httpx

from app.engine.ranking import haversine_km
from app.routing.instructions import compute_bearing_deg, format_maneuver_instruction
from app.routing.zones import (
    MUMBAI_CORRIDORS,
    MUMBAI_FLOOD_ZONES,
    corridor_touches_route,
    route_crosses_polygon,
)
from app.schemas import GeoLocation, NextStepDTO


@dataclass(frozen=True)
class RouteEstimate:
    hospital_id: str
    eta_low: float
    eta_high: float
    distance_km: float
    coordinates: list[tuple[float, float]]  # (lon, lat)
    steps: list[NextStepDTO]
    source: str  # "real" (OSRM) or "simulated" (fallback estimator)
    flood_affected: bool
    traffic_corridors: list[str]
    from_cache: bool = False


def time_of_day_factor(now: datetime) -> float:
    """Return Mumbai road-speed multiplier by IST hour of day."""
    ist_hour = (now.hour + 5) % 24
    if 8 <= ist_hour <= 11 or 17 <= ist_hour <= 21:
        return 1.38  # Morning and evening peak
    if 12 <= ist_hour <= 16:
        return 1.15  # Midday traffic
    return 0.92  # Late night / early morning


def _time_bucket(now: datetime) -> str:
    """15-minute bucket key for ETA cache."""
    minute_bucket = (now.minute // 15) * 15
    return f"{now.strftime('%Y-%m-%dT%H')}:{minute_bucket:02d}"


def _parse_osrm_steps(legs: list[dict[str, Any]], coords: list[tuple[float, float]]) -> list[NextStepDTO]:
    """Extract NextStepDTO list from OSRM leg steps."""
    parsed: list[NextStepDTO] = []
    for leg in legs:
        for step in leg.get("steps") or []:
            maneuver = step.get("maneuver") or {}
            bearing_after = float(maneuver.get("bearing_after") or 0.0) % 360.0
            parsed.append(
                NextStepDTO(
                    instruction=format_maneuver_instruction(step),
                    street=str(step.get("name") or "Mumbai Arterial Road").strip() or "Mumbai Arterial Road",
                    distance_m=max(0.0, round(float(step.get("distance") or 0.0), 1)),
                    maneuver_type=str(maneuver.get("type") or "continue"),
                    bearing_after=round(bearing_after, 1),
                )
            )
    if parsed:
        return parsed
    # Fallback single step if OSRM returned no steps
    bearing = compute_bearing_deg(coords[0][0], coords[0][1], coords[-1][0], coords[-1][1]) if len(coords) >= 2 else 0.0
    return [
        NextStepDTO(
            instruction="Continue on recommended corridor",
            street="Mumbai Arterial Road",
            distance_m=500.0,
            maneuver_type="depart",
            bearing_after=bearing,
        )
    ]


class RoutingService:
    """
    OSRM routing client with deterministic fallback, time-of-day and flood-zone
    adjustments, turn-by-turn steps, and in-memory ETA cache.
    """

    def __init__(
        self,
        osrm_url: str | None = None,
        timeout_seconds: float = 1.5,
        max_cache_entries: int = 2000,
    ) -> None:
        self.osrm_url = (osrm_url or os.getenv("OSRM_URL", "http://localhost:5000")).rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.max_cache_entries = max_cache_entries
        self._cache: OrderedDict[tuple[Any, ...], RouteEstimate] = OrderedDict()

    def clear_cache(self) -> None:
        self._cache.clear()

    def _query_osrm(
        self,
        origin: GeoLocation,
        dest: GeoLocation,
    ) -> tuple[float, float, list[tuple[float, float]], list[NextStepDTO]] | None:
        """
        Query local OSRM /route/v1/driving with steps=true, overview=full, geometries=geojson.
        Returns (base_minutes, distance_km, coords, steps) or None if unreachable.
        """
        url = (
            f"{self.osrm_url}/route/v1/driving/"
            f"{origin.lon},{origin.lat};{dest.lon},{dest.lat}"
        )
        try:
            resp = httpx.get(
                url,
                params={"overview": "full", "geometries": "geojson", "steps": "true"},
                timeout=self.timeout_seconds,
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            routes = data.get("routes") or []
            if not routes:
                return None
            best = routes[0]
            duration_min = float(best["duration"]) / 60.0
            distance_km = float(best["distance"]) / 1000.0
            raw_coords = best.get("geometry", {}).get("coordinates") or []
            coords = [(float(c[0]), float(c[1])) for c in raw_coords]
            if not coords:
                coords = [(origin.lon, origin.lat), (dest.lon, dest.lat)]
            steps = _parse_osrm_steps(best.get("legs") or [], coords)
            return (max(1.0, duration_min), max(0.2, distance_km), coords, steps)
        except Exception:
            return None

    def _fallback_route(
        self,
        origin: GeoLocation,
        dest: GeoLocation,
    ) -> tuple[float, float, list[tuple[float, float]], list[NextStepDTO]]:
        """
        Deterministic road-distance/time fallback when local OSRM is offline.
        Generates multi-point geometry and synthetic turn-by-turn steps.
        """
        straight_km = haversine_km(origin, dest)
        road_km = max(0.3, straight_km * 1.32)
        base_speed_kmh = 26.0
        base_minutes = max(2.0, (road_km / base_speed_kmh) * 60.0)

        # Create a 5-point slightly curved corridor so headings vary naturally
        mid_offset_lon = 0.0025 if dest.lat >= origin.lat else -0.0025
        coords: list[tuple[float, float]] = []
        for i in range(5):
            t = i / 4.0
            curve = (1.0 - abs(2.0 * t - 1.0)) * mid_offset_lon
            coords.append(
                (
                    round(origin.lon + (dest.lon - origin.lon) * t + curve, 6),
                    round(origin.lat + (dest.lat - origin.lat) * t, 6),
                )
            )

        total_m = road_km * 1000.0
        seg_m = round(total_m / 4.0, 1)
        corridor_names = [
            "Dr Ambedkar Road",
            "Annie Besant Road",
            "Western Express Highway",
            "Hospital Approach Road",
        ]
        maneuvers = ["depart", "turn", "continue", "arrive"]
        modifiers = ["straight", "left", "right", ""]

        steps: list[NextStepDTO] = []
        for i in range(4):
            b = compute_bearing_deg(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1])
            step_dict = {
                "maneuver": {"type": maneuvers[i], "modifier": modifiers[i]},
                "name": corridor_names[i],
                "distance": seg_m,
            }
            steps.append(
                NextStepDTO(
                    instruction=format_maneuver_instruction(step_dict),
                    street=corridor_names[i],
                    distance_m=seg_m,
                    maneuver_type=maneuvers[i],
                    bearing_after=b,
                )
            )
        return (base_minutes, road_km, coords, steps)

    def get_eta(
        self,
        origin: GeoLocation,
        dest_id: str,
        dest: GeoLocation,
        now: datetime,
        active_floods: set[str] | None = None,
        active_traffic_corridors: set[str] | None = None,
    ) -> RouteEstimate:
        """
        Compute ETA range (eta_low, eta_high) with time-of-day, flood-zone, and
        corridor traffic adjustments. Uses cache when inputs match.
        """
        floods = frozenset(active_floods or ())
        traffic = frozenset(active_traffic_corridors or ())
        cache_key = (
            round(origin.lat, 3),
            round(origin.lon, 3),
            dest_id,
            _time_bucket(now),
            floods,
            traffic,
        )
        cached = self._cache.get(cache_key)
        if cached is not None:
            self._cache.move_to_end(cache_key)
            return RouteEstimate(
                hospital_id=cached.hospital_id,
                eta_low=cached.eta_low,
                eta_high=cached.eta_high,
                distance_km=cached.distance_km,
                coordinates=cached.coordinates,
                steps=cached.steps,
                source=cached.source,
                flood_affected=cached.flood_affected,
                traffic_corridors=cached.traffic_corridors,
                from_cache=True,
            )

        osrm_res = self._query_osrm(origin, dest)
        if osrm_res is not None:
            base_minutes, distance_km, coords, steps = osrm_res
            route_source = "real"
        else:
            base_minutes, distance_km, coords, steps = self._fallback_route(origin, dest)
            route_source = "simulated"

        tod_factor = time_of_day_factor(now)
        adjusted_mid = base_minutes * tod_factor

        # Active corridor traffic scenario penalties
        hit_corridors: list[str] = []
        for cid in sorted(traffic):
            corridor = MUMBAI_CORRIDORS.get(cid)
            if corridor and corridor_touches_route(coords, corridor):
                adjusted_mid *= corridor.peak_multiplier
                hit_corridors.append(cid)

        # Active flood zone polygon penalties
        flood_affected = False
        for fid in sorted(floods):
            zone = MUMBAI_FLOOD_ZONES.get(fid)
            if zone and route_crosses_polygon(coords, zone.polygon):
                adjusted_mid = adjusted_mid * zone.penalty_multiplier + zone.extra_minutes
                flood_affected = True

        spread = 0.24 if flood_affected else (0.14 if route_source == "real" else 0.18)
        eta_low = round(max(1.5, adjusted_mid * (1.0 - spread)), 2)
        eta_high = round(max(eta_low + 1.0, adjusted_mid * (1.0 + spread)), 2)

        result = RouteEstimate(
            hospital_id=dest_id,
            eta_low=eta_low,
            eta_high=eta_high,
            distance_km=round(distance_km, 2),
            coordinates=coords,
            steps=steps,
            source=route_source,
            flood_affected=flood_affected,
            traffic_corridors=hit_corridors,
            from_cache=False,
        )
        self._cache[cache_key] = result
        if len(self._cache) > self.max_cache_entries:
            self._cache.popitem(last=False)
        return result
