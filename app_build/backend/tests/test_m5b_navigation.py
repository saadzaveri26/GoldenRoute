from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.routing.client import RoutingService
from app.routing.instructions import compute_bearing_deg, format_maneuver_instruction
from app.schemas import GeoLocation, IncidentRequest, ScenarioRequest
from app.sim.state import DEFAULT_TIME, SimulationManager


def test_format_maneuver_instructions():
    turn_left = {
        "maneuver": {"type": "turn", "modifier": "left"},
        "name": "LBS Marg",
        "distance": 302.0,
    }
    assert format_maneuver_instruction(turn_left) == "Turn left onto LBS Marg in 300 m"

    roundabout = {
        "maneuver": {"type": "roundabout", "exit": 2},
        "name": "Sion Circle",
        "distance": 150.0,
    }
    assert format_maneuver_instruction(roundabout) == "Take exit 2 at roundabout onto Sion Circle in 150 m"

    arrive = {"maneuver": {"type": "arrive"}, "name": "KEM Hospital", "distance": 0.0}
    assert format_maneuver_instruction(arrive) == "Arrive at recommended hospital"


def test_compute_bearing_deg_cardinal():
    # Northbound
    b_north = compute_bearing_deg(72.85, 19.00, 72.85, 19.05)
    assert b_north < 5.0 or b_north > 355.0
    # Eastbound
    b_east = compute_bearing_deg(72.85, 19.00, 72.90, 19.00)
    assert 85.0 <= b_east <= 95.0


def test_osrm_requests_steps_and_parses_next_step():
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "routes": [
            {
                "duration": 420.0,
                "distance": 3200.0,
                "geometry": {
                    "coordinates": [[72.8562, 19.0176], [72.849, 19.010], [72.8419, 19.0022]]
                },
                "legs": [
                    {
                        "steps": [
                            {
                                "name": "Dr Ambedkar Road",
                                "distance": 1200.0,
                                "maneuver": {"type": "depart", "modifier": "straight", "bearing_after": 210.0},
                            },
                            {
                                "name": "LBS Marg",
                                "distance": 300.0,
                                "maneuver": {"type": "turn", "modifier": "left", "bearing_after": 180.0},
                            },
                        ]
                    }
                ],
            }
        ]
    }
    svc = RoutingService(osrm_url="http://localhost:5000")
    with patch("app.routing.client.httpx.get", return_value=mock_resp) as mocked_get:
        est = svc.get_eta(
            GeoLocation(lat=19.0176, lon=72.8562),
            "hosp_kem_parel",
            GeoLocation(lat=19.0022, lon=72.8419),
            DEFAULT_TIME,
        )
        _, kwargs = mocked_get.call_args
        assert kwargs["params"]["steps"] == "true"
        assert kwargs["params"]["overview"] == "full"
        assert kwargs["params"]["geometries"] == "geojson"

    assert len(est.steps) == 2
    assert est.steps[1].instruction == "Turn left onto LBS Marg in 300 m"


def test_ws_position_tick_omits_route_geometry_and_includes_nav_fields():
    sim = SimulationManager(seed=42)
    resp, init_events = sim.create_incident(
        IncidentRequest(
            case_type="stroke",
            severity="critical",
            location=GeoLocation(lat=19.0176, lon=72.8562),
        )
    )
    assert resp.next_step is not None
    assert resp.remaining_distance_m > 0

    init_pos = next(e for e in init_events if e["type"] == "ambulance_position")
    assert "route_geometry" in init_pos
    assert "next_step" in init_pos
    assert "heading_deg" in init_pos
    assert "remaining_distance_m" in init_pos
    assert "eta_low" in init_pos and "eta_high" in init_pos

    tick_events = sim.tick()
    tick_pos = next(e for e in tick_events if e["type"] == "ambulance_position")
    assert "route_geometry" not in tick_pos
    assert "next_step" in tick_pos
    assert "heading_deg" in tick_pos


def test_recommendation_changed_includes_old_new_geometry_and_preserves_pre_alert():
    sim = SimulationManager(seed=42)
    resp, _ = sim.create_incident(
        IncidentRequest(
            case_type="cardiac",
            severity="critical",
            location=GeoLocation(lat=19.0176, lon=72.8562),
        )
    )
    events = sim.apply_scenario(
        ScenarioRequest(type="hospital_failure", params={"hospital_id": resp.primary_hospital_id})
    )
    rec_changed = next(e for e in events if e["type"] == "recommendation_changed")
    assert "old_route_geometry" in rec_changed
    assert "new_route_geometry" in rec_changed
    assert "decision_point" in rec_changed
    assert "reason" in rec_changed

    pre_alert = next(e for e in events if e["type"] == "pre_alert")
    assert set(pre_alert["payload"].keys()) == {
        "case_type",
        "severity",
        "vitals_summary",
        "eta",
        "ambulance_id",
    }

    # Verify HTTP /incident still returns clean 5-key pre_alert
    with TestClient(app) as client:
        r = client.post(
            "/incident",
            json={
                "case_type": "stroke",
                "severity": "critical",
                "location": {"lat": 19.0176, "lon": 72.8562},
            },
        )
        assert r.status_code == 200
        assert set(r.json()["pre_alert"].keys()) == {
            "case_type",
            "severity",
            "vitals_summary",
            "eta",
            "ambulance_id",
        }
