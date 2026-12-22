import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.rest import rest_router
from app.api.ws import ws_manager, ws_router
from app.sim.state import SimulationManager

logger = logging.getLogger("goldenroute.sim")


async def _sim_loop(app: FastAPI) -> None:
    while True:
        await asyncio.sleep(2.0)
        try:
            sim: SimulationManager = app.state.sim
            if sim.ambulances:
                events = await asyncio.to_thread(sim.tick)
                for event in events:
                    await ws_manager.broadcast(event)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Error in simulation tick loop; continuing")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.sim = SimulationManager(seed=42)
    task = asyncio.create_task(_sim_loop(app))
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="GoldenRoute API",
    description="Decision-support backend for Mumbai golden-hour ambulance routing and hospital pre-alert.",
    version="0.2.0",
    lifespan=lifespan,
)

cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

app.include_router(rest_router)
app.include_router(ws_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Return basic service health status."""
    return {"status": "ok", "service": "goldenroute-backend"}
