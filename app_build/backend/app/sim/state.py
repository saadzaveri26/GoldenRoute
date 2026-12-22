import json
import random
import threading
from collections import OrderedDict
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from app.engine.backup import select_primary_and_backup
from app.engine.ranking import RankedHospital, rank_hospitals
from app.routing.client import RouteEstimate, RoutingService
from app.routing.instructions import compute_bearing_deg
from app.routing.zones import MUMBAI_CORRIDORS, MUMBAI_FLOOD_ZONES
from app.schemas import (
    CaseType,
    DecisionPointDTO,
    GeoLocation,
    HospitalState,
    IncidentRequest,
    IncidentResponse,
    NextStepDTO,
    PreAlertPayload,
    RankedHospitalDTO,
    RequirementReadinessDTO,
    ScenarioRequest,
    Severity,
)
from app.sim.generator import DEFAULT_TIME, generate_hospital_states


DEFAULT_MUMBAI_ORIGIN = GeoLocation(lat=19.0176, lon=72.8562)


@dataclass
class ActiveAmbulance:
    ambulance_id: str
    case_type: CaseType
    severity: Severity
    vitals_summary: str
    origin: GeoLocation
    position: GeoLocation
    route_index: int = 0
    primary_route: list[tuple[float, float]] = field(default_factory=list)
    backup_route: list[tuple[float, float]] = field(default_factory=list)
    steps: list[NextStepDTO] = field(default_factory=list)
    primary_hospital_id: str = ""
    backup_hospital_id: str | None = None
    eta_minutes: float = 0.0
    eta_low: float = 0.0
    eta_high: float = 0.0
    total_distance_m: float = 0.0
    remaining_distance_m: float = 0.0
    heading_deg: float = 0.0
    speed_kmh: float = 32.0
    decision_point: DecisionPointDTO | None = None


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _heading_at_index(coords: list[tuple[float, float]], idx: int) -> float:
    if len(coords) < 2:
        return 0.0
    i0 = min(idx, len(coords) - 2)
    return compute_bearing_deg(coords[i0][0], coords[i0][1], coords[i0 + 1][0], coords[i0 + 1][1])


def _step_for_progress(steps: list[NextStepDTO], route_index: int, route_len: int) -> NextStepDTO | None:
    if not steps:
        return None
    if route_len <= 1:
        return steps[0]
    frac = min(1.0, max(0.0, route_index / (route_len - 1)))
    step_idx = min(len(steps) - 1, int(frac * len(steps)))
    return steps[step_idx]


def _to_ranked_dto(item: RankedHospital, route: RouteEstimate) -> RankedHospitalDTO:
    return RankedHospitalDTO(
        hospital=item.hospital,
        p_ready=item.readiness.p_ready,
        p_low=item.readiness.p_low,
        p_high=item.readiness.p_high,
        band_width=item.readiness.band_width,
        status_label=item.readiness.status_label,
        eta_low=item.eta_low,
        eta_high=item.eta_high,
        eta_mid=item.eta_mid,
        expected_minutes=item.expected_minutes,
        route_source=route.source,  # type: ignore[arg-type]
        flood_affected=route.flood_affected,
        explanation=item.explanation,
        requirements=[
            RequirementReadinessDTO(
                name=r.name,
                label=r.label,
                observed=r.observed,
                prior=r.prior,
                probability=r.probability,
            )
            for r in item.readiness.requirements
        ],
    )


class SimulationManager:
    """In-memory deterministic simulator state for Mumbai hospitals and ambulances."""

    MAX_ACTIVE_AMBULANCES = 20

    def __init__(self, seed: int = 42, routing: RoutingService | None = None) -> None:
        self._lock = threading.RLock()
        self.seed = seed
        self.routing = routing or RoutingService()
        self.sim_time = DEFAULT_TIME
        self.hospitals: dict[str, HospitalState] = {}
        self.active_floods: set[str] = set()
        self.active_traffic: set[str] = set()
        self.failed_hospitals: set[str] = set()
        self.ambulances: OrderedDict[str, ActiveAmbulance] = OrderedDict()
        self._runs_cache: OrderedDict[int, dict[str, Any]] = OrderedDict()
        self._ambulance_seq = 0
        self.snapshot_version = 1
        self.reset(seed=seed)

    def reset(self, seed: int | None = None) -> None:
        with self._lock:
            if seed is not None:
                self.seed = seed
            self.sim_time = DEFAULT_TIME
            states = generate_hospital_states(seed=self.seed, at_time=self.sim_time)
            self.hospitals = {h.hospital_id: h for h in states}
            self.active_floods.clear()
            self.active_traffic.clear()
            self.failed_hospitals.clear()
            self.ambulances.clear()
            self._ambulance_seq = 0
            self.routing.clear_cache()
            self.snapshot_version += 1

    def _evaluate_for_origin(
        self,
        origin: GeoLocation,
        case_type: CaseType,
    ) -> tuple[list[RankedHospital], dict[str, RouteEstimate]]:
        hospital_list = list(self.hospitals.values())
        routes: dict[str, RouteEstimate] = {}
        etas: dict[str, tuple[float, float]] = {}

        for h in hospital_list:
            est = self.routing.get_eta(
                origin=origin,
                dest_id=h.hospital_id,
                dest=h.location,
                now=self.sim_time,
                active_floods=self.active_floods,
                active_traffic_corridors=self.active_traffic,
            )
            routes[h.hospital_id] = est
            etas[h.hospital_id] = (est.eta_low, est.eta_high)

        ranked = rank_hospitals(hospital_list, case_type, etas, self.sim_time)
        return ranked, routes

    def get_hospitals_ranked(
        self,
        case_type: CaseType = "stroke",
        origin: GeoLocation | None = None,
    ) -> list[RankedHospitalDTO]:
        with self._lock:
            ref_origin = origin or DEFAULT_MUMBAI_ORIGIN
            ranked, routes = self._evaluate_for_origin(ref_origin, case_type)
            return [_to_ranked_dto(item, routes[item.hospital.hospital_id]) for item in ranked]

    def _build_position_event(
        self,
        amb: ActiveAmbulance,
        now_iso: str,
        include_route_geometry: bool,
    ) -> dict[str, Any]:
        next_step = _step_for_progress(amb.steps, amb.route_index, len(amb.primary_route))
        event: dict[str, Any] = {
            "type": "ambulance_position",
            "server_time": now_iso,
            "ambulance_id": amb.ambulance_id,
            "position": amb.position.model_dump(),
            "speed": amb.speed_kmh,
            "primary": amb.primary_hospital_id,
            "backup": amb.backup_hospital_id,
            "eta_minutes": amb.eta_minutes,
            "eta_low": amb.eta_low,
            "eta_high": amb.eta_high,
            "heading_deg": amb.heading_deg,
            "remaining_distance_m": amb.remaining_distance_m,
            "next_step": next_step.model_dump() if next_step else None,
        }
        if include_route_geometry:
            event["route_geometry"] = amb.primary_route
            event["current_route"] = amb.primary_route
            event["backup_route"] = amb.backup_route
        return event

    def create_incident(self, req: IncidentRequest) -> tuple[IncidentResponse, list[dict[str, Any]]]:
        with self._lock:
            self._ambulance_seq += 1
            amb_id = f"amb-{self._ambulance_seq:03d}"

            ranked, routes = self._evaluate_for_origin(req.location, req.case_type)
            selection = select_primary_and_backup(ranked, req.location)

            primary_id = selection.primary.hospital.hospital_id
            backup_id = selection.backup.hospital.hospital_id if selection.backup else None
            primary_est = routes[primary_id]
            primary_route = primary_est.coordinates
            backup_route = routes[backup_id].coordinates if backup_id else []
            total_dist_m = round(primary_est.distance_km * 1000.0, 1)
            heading = _heading_at_index(primary_route, 0)

            dp_dto = (
                DecisionPointDTO(
                    location=selection.decision_point.location,
                    progress=selection.decision_point.progress,
                    note=selection.decision_point.note,
                )
                if selection.decision_point
                else None
            )

            amb = ActiveAmbulance(
                ambulance_id=amb_id,
                case_type=req.case_type,
                severity=req.severity,
                vitals_summary=req.vitals_summary,
                origin=req.location,
                position=req.location,
                route_index=0,
                primary_route=primary_route,
                backup_route=backup_route,
                steps=primary_est.steps,
                primary_hospital_id=primary_id,
                backup_hospital_id=backup_id,
                eta_minutes=selection.primary.eta_mid,
                eta_low=selection.primary.eta_low,
                eta_high=selection.primary.eta_high,
                total_distance_m=total_dist_m,
                remaining_distance_m=total_dist_m,
                heading_deg=heading,
                decision_point=dp_dto,
            )
            self.ambulances[amb_id] = amb
            if len(self.ambulances) > self.MAX_ACTIVE_AMBULANCES:
                self.ambulances.popitem(last=False)
            self.snapshot_version += 1

            pre_alert = PreAlertPayload(
                case_type=req.case_type,
                severity=req.severity,
                vitals_summary=req.vitals_summary,
                eta=round(selection.primary.eta_mid, 1),
                ambulance_id=amb_id,
            )
            first_step = _step_for_progress(amb.steps, 0, len(primary_route))

            response = IncidentResponse(
                ambulance_id=amb_id,
                case_type=req.case_type,
                severity=req.severity,
                advisory_note=(
                    f"Recommended: {selection.primary.hospital.name} "
                    f"({selection.primary.explanation})"
                ),
                primary_hospital_id=primary_id,
                backup_hospital_id=backup_id,
                decision_point=dp_dto,
                primary_route=primary_route,
                backup_route=backup_route,
                next_step=first_step,
                heading_deg=heading,
                remaining_distance_m=total_dist_m,
                eta_low=selection.primary.eta_low,
                eta_high=selection.primary.eta_high,
                ranked_hospitals=[
                    _to_ranked_dto(item, routes[item.hospital.hospital_id]) for item in ranked
                ],
                pre_alert=pre_alert,
            )

            now_iso = _iso_now()
            events: list[dict[str, Any]] = [
                self._build_position_event(amb, now_iso, include_route_geometry=True),
                {
                    "type": "pre_alert",
                    "server_time": now_iso,
                    "hospital_id": primary_id,
                    "payload": pre_alert.model_dump(),
                },
            ]
            return response, events

    def apply_scenario(self, req: ScenarioRequest) -> list[dict[str, Any]]:
        with self._lock:
            return self._apply_scenario_locked(req)

    def _apply_scenario_locked(self, req: ScenarioRequest) -> list[dict[str, Any]]:
        now_iso = _iso_now()
        events: list[dict[str, Any]] = []

        if req.type == "reset":
            seed = int(req.params.get("seed", self.seed))
            self.reset(seed=seed)
            events.append(
                {
                    "type": "scenario_applied",
                    "server_time": now_iso,
                    "event": "reset",
                    "target": f"seed:{self.seed}",
                }
            )
            return events

        if req.type == "flood":
            zone_id = str(req.params.get("zone_id", "hindmata"))
            if zone_id in MUMBAI_FLOOD_ZONES:
                self.active_floods.add(zone_id)
                self.snapshot_version += 1
                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "flood",
                        "target": zone_id,
                        "name": MUMBAI_FLOOD_ZONES[zone_id].name,
                    }
                )

        elif req.type == "traffic":
            corridor_id = str(req.params.get("corridor_id", "weh"))
            if corridor_id in MUMBAI_CORRIDORS:
                self.active_traffic.add(corridor_id)
                self.snapshot_version += 1
                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "traffic",
                        "target": corridor_id,
                        "name": MUMBAI_CORRIDORS[corridor_id].name,
                    }
                )

        elif req.type == "hospital_failure":
            hospital_id = str(req.params.get("hospital_id", ""))
            if not hospital_id and self.ambulances:
                first_amb = next(iter(self.ambulances.values()))
                hospital_id = first_amb.primary_hospital_id
            elif not hospital_id and self.hospitals:
                hospital_id = next(iter(self.hospitals.keys()))

            hosp = self.hospitals.get(hospital_id)
            if hosp is not None:
                updated = hosp.model_copy(deep=True)
                updated.reported_at = self.sim_time
                updated.beds.icu = 0
                updated.beds.ccu = 0
                updated.beds.trauma = 0
                updated.specialists_on_duty.cardiologist = 0
                updated.specialists_on_duty.neurologist = 0
                updated.specialists_on_duty.trauma_surgeon = 0
                updated.resources.ct = False
                updated.resources.cath_lab = False
                self.hospitals[hospital_id] = updated
                self.failed_hospitals.add(hospital_id)
                self.snapshot_version += 1

                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "hospital_failure",
                        "target": hospital_id,
                        "name": updated.name,
                    }
                )
                events.append(
                    {
                        "type": "hospital_update",
                        "server_time": now_iso,
                        "hospital": updated.model_dump(mode="json"),
                    }
                )

        elif req.type == "clear":
            event_type = str(req.params.get("event_type", ""))
            target = str(req.params.get("target", ""))
            if event_type == "flood" and target in self.active_floods:
                self.active_floods.discard(target)
                self.snapshot_version += 1
                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "clear",
                        "cleared_type": "flood",
                        "target": target,
                        "name": MUMBAI_FLOOD_ZONES[target].name if target in MUMBAI_FLOOD_ZONES else target,
                    }
                )
            elif event_type == "traffic" and target in self.active_traffic:
                self.active_traffic.discard(target)
                self.snapshot_version += 1
                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "clear",
                        "cleared_type": "traffic",
                        "target": target,
                        "name": MUMBAI_CORRIDORS[target].name if target in MUMBAI_CORRIDORS else target,
                    }
                )
            elif event_type == "hospital_failure" and target in self.failed_hospitals:
                baseline = generate_hospital_states(seed=self.seed, at_time=self.sim_time)
                restored = next((h for h in baseline if h.hospital_id == target), None)
                if restored is not None:
                    self.hospitals[target] = restored
                self.failed_hospitals.discard(target)
                self.snapshot_version += 1
                events.append(
                    {
                        "type": "scenario_applied",
                        "server_time": now_iso,
                        "event": "clear",
                        "cleared_type": "hospital_failure",
                        "target": target,
                        "name": restored.name if restored else target,
                    }
                )

        events.extend(self._rerank_all_ambulances(reason=f"Scenario applied: {req.type}"))
        return events

    def _rerank_all_ambulances(self, reason: str) -> list[dict[str, Any]]:
        now_iso = _iso_now()
        events: list[dict[str, Any]] = []

        for amb in self.ambulances.values():
            ranked, routes = self._evaluate_for_origin(amb.position, amb.case_type)
            selection = select_primary_and_backup(ranked, amb.position)
            new_primary = selection.primary.hospital.hospital_id
            new_backup = selection.backup.hospital.hospital_id if selection.backup else None

            if new_primary != amb.primary_hospital_id:
                old_primary = amb.primary_hospital_id
                old_route_geometry = list(amb.primary_route)
                new_est = routes[new_primary]

                amb.primary_hospital_id = new_primary
                amb.backup_hospital_id = new_backup
                amb.primary_route = new_est.coordinates
                amb.backup_route = routes[new_backup].coordinates if new_backup else []
                amb.steps = new_est.steps
                amb.route_index = 0
                amb.eta_minutes = selection.primary.eta_mid
                amb.eta_low = selection.primary.eta_low
                amb.eta_high = selection.primary.eta_high
                amb.total_distance_m = round(new_est.distance_km * 1000.0, 1)
                amb.remaining_distance_m = amb.total_distance_m
                amb.heading_deg = _heading_at_index(amb.primary_route, 0)
                amb.decision_point = (
                    DecisionPointDTO(
                        location=selection.decision_point.location,
                        progress=selection.decision_point.progress,
                        note=selection.decision_point.note,
                    )
                    if selection.decision_point
                    else None
                )

                events.append(
                    {
                        "type": "recommendation_changed",
                        "server_time": now_iso,
                        "ambulance_id": amb.ambulance_id,
                        "old_primary": old_primary,
                        "new_primary": new_primary,
                        "old_route_geometry": old_route_geometry,
                        "new_route_geometry": amb.primary_route,
                        "decision_point": amb.decision_point.model_dump() if amb.decision_point else None,
                        "reason": f"{reason}. Recommended switch to {selection.primary.hospital.name}.",
                    }
                )
                events.append(
                    self._build_position_event(amb, now_iso, include_route_geometry=True)
                )

                pre_alert = PreAlertPayload(
                    case_type=amb.case_type,
                    severity=amb.severity,
                    vitals_summary=amb.vitals_summary,
                    eta=round(amb.eta_minutes, 1),
                    ambulance_id=amb.ambulance_id,
                )
                events.append(
                    {
                        "type": "pre_alert",
                        "server_time": now_iso,
                        "hospital_id": new_primary,
                        "payload": pre_alert.model_dump(),
                    }
                )

        return events

    def tick(self) -> list[dict[str, Any]]:
        """Advance simulation clock and move active ambulances one step along route."""
        with self._lock:
            self.sim_time = self.sim_time + timedelta(seconds=10)
            now_iso = _iso_now()
            events: list[dict[str, Any]] = []

            for amb in list(self.ambulances.values()):
                if amb.primary_route and amb.route_index < len(amb.primary_route) - 1:
                    amb.route_index += 1
                    lon, lat = amb.primary_route[amb.route_index]
                    amb.position = GeoLocation(lat=lat, lon=lon)
                    amb.heading_deg = _heading_at_index(amb.primary_route, amb.route_index)

                    remaining_frac = max(
                        0.0,
                        (len(amb.primary_route) - 1 - amb.route_index)
                        / max(1, len(amb.primary_route) - 1),
                    )
                    amb.eta_minutes = round(max(1.0, amb.eta_minutes * remaining_frac), 2)
                    amb.eta_low = round(max(1.0, amb.eta_low * remaining_frac), 2)
                    amb.eta_high = round(max(amb.eta_low + 0.5, amb.eta_high * remaining_frac), 2)
                    amb.remaining_distance_m = round(amb.total_distance_m * remaining_frac, 1)

                # Routine tick omits route_geometry to avoid redundant payload on every tick
                events.append(self._build_position_event(amb, now_iso, include_route_geometry=False))

            return events

    def get_full_state_message(self) -> dict[str, Any]:
        with self._lock:
            return {
                "type": "full_state",
                "server_time": _iso_now(),
                "seed": self.seed,
                "snapshot_version": self.snapshot_version,
                "active_floods": sorted(self.active_floods),
                "active_traffic": sorted(self.active_traffic),
                "failed_hospitals": sorted(self.failed_hospitals),
                "hospitals": [h.model_dump(mode="json") for h in self.hospitals.values()],
                "ambulances": [
                    {
                        "ambulance_id": a.ambulance_id,
                        "case_type": a.case_type,
                        "severity": a.severity,
                        "position": a.position.model_dump(),
                        "primary": a.primary_hospital_id,
                        "backup": a.backup_hospital_id,
                        "primary_route": a.primary_route,
                        "backup_route": a.backup_route,
                        "eta_minutes": a.eta_minutes,
                        "eta_low": a.eta_low,
                        "eta_high": a.eta_high,
                        "heading_deg": a.heading_deg,
                        "remaining_distance_m": a.remaining_distance_m,
                        "next_step": (
                            s.model_dump()
                            if (s := _step_for_progress(a.steps, a.route_index, len(a.primary_route)))
                            else None
                        ),
                    }
                    for a in self.ambulances.values()
                ],
            }

    def get_snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {
                "version": self.snapshot_version,
                "server_time": _iso_now(),
                "seed": self.seed,
                "freshness": "live",
                "active_floods": sorted(self.active_floods),
                "active_traffic": sorted(self.active_traffic),
                "failed_hospitals": sorted(self.failed_hospitals),
                "hospitals": [h.model_dump(mode="json") for h in self.hospitals.values()],
            }

    def get_or_simulate_run(self, seed: int) -> dict[str, Any]:
        with self._lock:
            cached = self._runs_cache.get(seed)
            if cached is not None:
                self._runs_cache.move_to_end(seed)
                return cached

        repo_root = Path(__file__).resolve().parents[4]
        run_file = repo_root / "app_build" / ".data" / "runs" / f"{seed}.json"
        if run_file.exists():
            result = json.loads(run_file.read_text(encoding="utf-8"))
        else:
            rng = random.Random(seed)
            sim_hospitals = generate_hospital_states(seed=seed, at_time=DEFAULT_TIME)
            cases: list[CaseType] = ["stroke", "cardiac", "trauma", "obstetric"]
            incidents_out: list[dict[str, Any]] = []
            nearest_total = 0.0
            readiness_total = 0.0
            bounces_avoided = 0

            for idx in range(5):
                origin = GeoLocation(
                    lat=round(18.96 + rng.random() * 0.16, 4),
                    lon=round(72.81 + rng.random() * 0.10, 4),
                )
                case = cases[idx % len(cases)]
                etas = {
                    h.hospital_id: (
                        self.routing.get_eta(origin, h.hospital_id, h.location, DEFAULT_TIME).eta_low,
                        self.routing.get_eta(origin, h.hospital_id, h.location, DEFAULT_TIME).eta_high,
                    )
                    for h in sim_hospitals
                }
                ranked = rank_hospitals(sim_hospitals, case, etas, DEFAULT_TIME)
                nearest = min(ranked, key=lambda r: (r.eta_mid, r.hospital.hospital_id))
                best = ranked[0]

                nearest_total += nearest.expected_minutes
                readiness_total += best.expected_minutes
                if nearest.hospital.hospital_id != best.hospital.hospital_id:
                    bounces_avoided += 1

                incidents_out.append(
                    {
                        "incident_index": idx + 1,
                        "case_type": case,
                        "origin": origin.model_dump(),
                        "nearest_hospital": nearest.hospital.name,
                        "nearest_expected_minutes": nearest.expected_minutes,
                        "recommended_hospital": best.hospital.name,
                        "recommended_expected_minutes": best.expected_minutes,
                    }
                )

            result = {
                "seed": seed,
                "source": "simulated",
                "incidents": incidents_out,
                "summary": {
                    "nearest_avg_expected_minutes": round(nearest_total / 5.0, 2),
                    "goldenroute_avg_expected_minutes": round(readiness_total / 5.0, 2),
                    "minutes_saved_avg": round((nearest_total - readiness_total) / 5.0, 2),
                    "potential_bounces_avoided": bounces_avoided,
                },
            }

        with self._lock:
            self._runs_cache[seed] = result
            if len(self._runs_cache) > 32:
                self._runs_cache.popitem(last=False)
        return result
