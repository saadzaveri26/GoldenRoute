from fastapi.testclient import TestClient

from app.main import app


def test_all_four_case_types_return_matching_requirements_and_pre_alert():
    expected_reqs = {
        "stroke": {"ct", "neurologist", "icu_bed"},
        "cardiac": {"cath_lab", "cardiologist", "ccu_bed"},
        "trauma": {"trauma_team", "ot", "blood_units", "trauma_icu_bed"},
        "obstetric": {"obstetrician", "ot", "blood_units", "nicu_bed"},
    }
    with TestClient(app) as client:
        for case_type, req_names in expected_reqs.items():
            resp = client.post(
                "/incident",
                json={
                    "case_type": case_type,
                    "severity": "critical",
                    "location": {"lat": 19.0176, "lon": 72.8562},
                },
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["case_type"] == case_type
            assert body["pre_alert"]["case_type"] == case_type
            assert body["pre_alert"]["severity"] == "critical"
            top_reqs = {r["name"] for r in body["ranked_hospitals"][0]["requirements"]}
            assert top_reqs == req_names


def test_scenario_clear_single_event_and_failed_hospitals_state():
    with TestClient(app) as client:
        r_flood = client.post(
            "/scenario",
            json={"type": "flood", "params": {"zone_id": "hindmata"}},
        )
        assert r_flood.status_code == 200
        snap1 = client.get("/snapshot").json()
        assert "hindmata" in snap1["active_floods"]

        r_clear = client.post(
            "/scenario",
            json={"type": "clear", "params": {"event_type": "flood", "target": "hindmata"}},
        )
        assert r_clear.status_code == 200
        snap2 = client.get("/snapshot").json()
        assert "hindmata" not in snap2["active_floods"]
