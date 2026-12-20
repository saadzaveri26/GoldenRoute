from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

from app.routing.client import RoutingService, time_of_day_factor
from app.schemas import GeoLocation


# 10:30 UTC -> 16:00 IST (midday)
MIDDAY_UTC = datetime(2026, 12, 20, 10, 30, 0, tzinfo=timezone.utc)
# 14:00 UTC -> 19:30 IST (evening peak)
PEAK_UTC = datetime(2026, 12, 20, 14, 0, 0, tzinfo=timezone.utc)
# 22:00 UTC -> 03:30 IST (late night)
NIGHT_UTC = datetime(2026, 12, 20, 22, 0, 0, tzinfo=timezone.utc)


def test_time_of_day_factor_peak_vs_night():
    assert time_of_day_factor(PEAK_UTC) > time_of_day_factor(MIDDAY_UTC)
    assert time_of_day_factor(MIDDAY_UTC) > time_of_day_factor(NIGHT_UTC)


def test_fallback_when_osrm_unreachable():
    svc = RoutingService(osrm_url="http://127.0.0.1:59999", timeout_seconds=0.1)
    origin = GeoLocation(lat=19.0176, lon=72.8562)
    dest = GeoLocation(lat=19.0022, lon=72.8419)  # KEM Hospital

    est = svc.get_eta(origin, "hosp_kem_parel", dest, MIDDAY_UTC)
    assert est.source == "simulated"
    assert est.eta_low < est.eta_high
    assert est.distance_km > 0
    assert len(est.coordinates) >= 2
    assert est.from_cache is False


def test_osrm_response_parsed_as_real():
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "routes": [
            {
                "duration": 600.0,  # 10 min
                "distance": 4500.0,  # 4.5 km
                "geometry": {
                    "coordinates": [[72.8562, 19.0176], [72.8419, 19.0022]],
                },
            }
        ]
    }
    svc = RoutingService(osrm_url="http://localhost:5000")
    origin = GeoLocation(lat=19.0176, lon=72.8562)
    dest = GeoLocation(lat=19.0022, lon=72.8419)

    with patch("app.routing.client.httpx.get", return_value=mock_resp):
        est = svc.get_eta(origin, "hosp_kem_parel", dest, NIGHT_UTC)

    assert est.source == "real"
    assert est.distance_km == 4.5
    assert est.eta_low < est.eta_high


def test_flood_zone_penalty_applies_when_route_crosses_hindmata():
    svc = RoutingService(osrm_url="http://127.0.0.1:59999", timeout_seconds=0.1)
    # Dadar East -> KEM Parel crosses Hindmata polygon (72.842..72.8515, 19.0055..19.0145)
    origin = GeoLocation(lat=19.0180, lon=72.8500)
    dest = GeoLocation(lat=19.0022, lon=72.8419)

    dry = svc.get_eta(origin, "hosp_kem_parel", dest, MIDDAY_UTC)
    flooded = svc.get_eta(
        origin,
        "hosp_kem_parel",
        dest,
        MIDDAY_UTC,
        active_floods={"hindmata"},
    )

    assert dry.flood_affected is False
    assert flooded.flood_affected is True
    assert flooded.eta_low > dry.eta_high


def test_eta_cache_hit_and_invalidation_on_scenario_change():
    svc = RoutingService(osrm_url="http://127.0.0.1:59999", timeout_seconds=0.1)
    origin = GeoLocation(lat=19.0510, lon=72.8286)
    dest = GeoLocation(lat=19.0958, lon=72.8404)

    first = svc.get_eta(origin, "hosp_nanavati_vile_parle", dest, MIDDAY_UTC)
    second = svc.get_eta(origin, "hosp_nanavati_vile_parle", dest, MIDDAY_UTC)
    with_traffic = svc.get_eta(
        origin,
        "hosp_nanavati_vile_parle",
        dest,
        MIDDAY_UTC,
        active_traffic_corridors={"weh"},
    )

    assert first.from_cache is False
    assert second.from_cache is True
    assert with_traffic.from_cache is False
    assert with_traffic.eta_low > first.eta_low
