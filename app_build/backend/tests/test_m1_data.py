import json
from pathlib import Path

from app.schemas import HospitalState
from app.sim.generator import generate_hospital_states, write_hospitals_snapshot


def test_deterministic_generation_same_seed():
    run_a = generate_hospital_states(seed=42)
    run_b = generate_hospital_states(seed=42)
    assert [h.model_dump() for h in run_a] == [h.model_dump() for h in run_b]


def test_different_seed_changes_capacity():
    run_a = generate_hospital_states(seed=42)
    run_b = generate_hospital_states(seed=99)
    assert [h.model_dump() for h in run_a] != [h.model_dump() for h in run_b]


def test_source_and_feed_labels():
    states = generate_hospital_states(seed=42)
    assert len(states) >= 20
    feeds = {s.feed for s in states}
    assert "none" in feeds
    assert "live" in feeds
    for s in states:
        assert s.source == "real"
        assert s.capacity_source == "simulated"
        # Mumbai bounding box sanity check
        assert 18.85 <= s.location.lat <= 19.30
        assert 72.75 <= s.location.lon <= 73.05


def test_hospitals_json_file_valid(tmp_path: Path):
    out = tmp_path / "hospitals.json"
    write_hospitals_snapshot(out, seed=42)
    data = json.loads(out.read_text(encoding="utf-8"))
    assert data["seed"] == 42
    assert data["capacity_source"] == "simulated"
    validated = [HospitalState.model_validate(item) for item in data["hospitals"]]
    assert len(validated) == len(data["hospitals"])
