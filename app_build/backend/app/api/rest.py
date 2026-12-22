import asyncio
from typing import Any

from fastapi import APIRouter, Path as PathParam, Query, Request

from app.api.ws import ws_manager
from app.schemas import (
    CaseType,
    GeoLocation,
    IncidentRequest,
    IncidentResponse,
    RankedHospitalDTO,
    ScenarioRequest,
)

rest_router = APIRouter()


@rest_router.get("/hospitals", response_model=list[RankedHospitalDTO])
def get_hospitals(
    request: Request,
    case_type: CaseType = Query(default="stroke"),
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lon: float | None = Query(default=None, ge=-180.0, le=180.0),
) -> list[RankedHospitalDTO]:
    sim = request.app.state.sim
    origin = GeoLocation(lat=lat, lon=lon) if (lat is not None and lon is not None) else None
    return sim.get_hospitals_ranked(case_type=case_type, origin=origin)


@rest_router.post("/incident", response_model=IncidentResponse)
async def create_incident(request: Request, body: IncidentRequest) -> IncidentResponse:
    sim = request.app.state.sim
    response, events = await asyncio.to_thread(sim.create_incident, body)
    for event in events:
        await ws_manager.broadcast(event)
    return response


@rest_router.post("/scenario")
async def trigger_scenario(request: Request, body: ScenarioRequest) -> dict[str, Any]:
    sim = request.app.state.sim
    events = await asyncio.to_thread(sim.apply_scenario, body)
    for event in events:
        await ws_manager.broadcast(event)
    return {
        "status": "ok",
        "events_emitted": len(events),
        "events": events,
    }


@rest_router.get("/snapshot")
def get_snapshot(request: Request) -> dict[str, Any]:
    sim = request.app.state.sim
    return sim.get_snapshot()


@rest_router.get("/runs/{seed}")
def get_run_by_seed(
    request: Request,
    seed: int = PathParam(..., ge=0, le=100000),
) -> dict[str, Any]:
    sim = request.app.state.sim
    return sim.get_or_simulate_run(seed)
