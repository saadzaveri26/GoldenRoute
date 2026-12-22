from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import app
from app.routing.client import RoutingService
from app.schemas import GeoLocation, IncidentRequest
from app.sim.state import DEFAULT_TIME, SimulationManager


def test_routing_cache_is_bounded():
    svc = RoutingService(osrm_url="http://127.0.0.1:59999", timeout_seconds=0.05, max_cache_entries=3)
    for i in range(5):
        svc.get_eta(
            GeoLocation(lat=19.0 + i * 0.01, lon=72.85),
            "hosp_kem_parel",
            GeoLocation(lat=19.0022, lon=72.8419),
            DEFAULT_TIME,
        )
    assert len(svc._cache) == 3


def test_ambulances_are_bounded_at_max():
    sim = SimulationManager(seed=42)
    for _ in range(25):
        sim.create_incident(
            IncidentRequest(
                case_type="stroke",
                severity="critical",
                location=GeoLocation(lat=19.0176, lon=72.8562),
            )
        )
    assert len(sim.ambulances) == SimulationManager.MAX_ACTIVE_AMBULANCES


def test_runs_seed_rejects_negative_or_huge_seed():
    with TestClient(app) as client:
        assert client.get("/runs/-1").status_code == 422
        assert client.get("/runs/99999999").status_code == 422
        assert client.get("/runs/42").status_code == 200


def test_websocket_rejects_disallowed_origin():
    with TestClient(app) as client:
        try:
            with client.websocket_connect("/ws", headers={"origin": "https://evil.example"}):
                assert False, "Expected WebSocket rejection for disallowed origin"
        except WebSocketDisconnect as exc:
            assert exc.code == 1008
