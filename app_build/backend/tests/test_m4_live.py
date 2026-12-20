from fastapi.testclient import TestClient

from app.main import app


def test_health_and_hospitals():
    with TestClient(app) as client:
        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"

        r_hosp = client.get("/hospitals", params={"case_type": "cardiac"})
        assert r_hosp.status_code == 200
        data = r_hosp.json()
        assert len(data) == 24
        assert data[0]["hospital"]["source"] == "real"
        assert data[0]["hospital"]["capacity_source"] == "simulated"


def test_incident_and_strict_pre_alert_privacy():
    with TestClient(app) as client:
        # Reject extra PII fields
        bad = client.post(
            "/incident",
            json={
                "case_type": "stroke",
                "severity": "critical",
                "location": {"lat": 19.0176, "lon": 72.8562},
                "patient_name": "Should Fail",
            },
        )
        assert bad.status_code == 422

        ok = client.post(
            "/incident",
            json={
                "case_type": "stroke",
                "severity": "critical",
                "location": {"lat": 19.0176, "lon": 72.8562},
                "vitals_summary": "BP 160/95, GCS 11",
            },
        )
        assert ok.status_code == 200
        body = ok.json()
        assert "recommended" in body["advisory_note"].lower()
        assert body["primary_hospital_id"] != body["backup_hospital_id"]

        # Pre-alert payload must contain ONLY the 5 allowed keys
        assert set(body["pre_alert"].keys()) == {
            "case_type",
            "severity",
            "vitals_summary",
            "eta",
            "ambulance_id",
        }


def test_scenario_hospital_failure_switches_recommendation_and_reset():
    with TestClient(app) as client:
        inc = client.post(
            "/incident",
            json={
                "case_type": "cardiac",
                "severity": "critical",
                "location": {"lat": 19.0176, "lon": 72.8562},
            },
        ).json()
        orig_primary = inc["primary_hospital_id"]

        scen = client.post(
            "/scenario",
            json={"type": "hospital_failure", "params": {"hospital_id": orig_primary}},
        )
        assert scen.status_code == 200
        events = scen.json()["events"]
        event_types = [e["type"] for e in events]
        assert "scenario_applied" in event_types
        assert "hospital_update" in event_types
        assert "recommendation_changed" in event_types

        reset = client.post("/scenario", json={"type": "reset", "params": {"seed": 42}})
        assert reset.status_code == 200
        assert reset.json()["events"][0]["event"] == "reset"


def test_snapshot_and_runs_seed():
    with TestClient(app) as client:
        snap = client.get("/snapshot")
        assert snap.status_code == 200
        assert snap.json()["freshness"] == "live"
        assert len(snap.json()["hospitals"]) == 24

        run_a = client.get("/runs/42").json()
        run_b = client.get("/runs/42").json()
        assert run_a["seed"] == 42
        assert run_a["source"] == "simulated"
        assert run_a == run_b


def test_websocket_sends_full_state_on_connect():
    with TestClient(app) as client:
        with client.websocket_connect("/ws") as ws:
            msg = ws.receive_json()
            assert msg["type"] == "full_state"
            assert "server_time" in msg
            assert len(msg["hospitals"]) == 24
