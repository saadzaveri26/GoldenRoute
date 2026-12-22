import os
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect


def _allowed_ws_origins() -> set[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    return {o.strip().rstrip("/") for o in raw.split(",") if o.strip() and o.strip() != "*"}


class ConnectionManager:
    """Tracks active WebSocket connections with a concurrency cap."""

    MAX_CONNECTIONS = 50

    def __init__(self) -> None:
        self.active: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> bool:
        if len(self.active) >= self.MAX_CONNECTIONS:
            await websocket.close(code=1013)
            return False
        await websocket.accept()
        self.active.append(websocket)
        return True

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active:
            self.active.remove(websocket)

    async def broadcast(self, message: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)


ws_manager = ConnectionManager()
ws_router = APIRouter()


@ws_router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    origin = websocket.headers.get("origin")
    if origin is not None:
        allowed = _allowed_ws_origins()
        if allowed and origin.rstrip("/") not in allowed:
            await websocket.close(code=1008)
            return

    if not await ws_manager.connect(websocket):
        return

    sim = websocket.app.state.sim
    try:
        await websocket.send_json(sim.get_full_state_message())
        while True:
            msg = await websocket.receive_text()
            if msg.strip().lower() == "sync":
                await websocket.send_json(sim.get_full_state_message())
    except (WebSocketDisconnect, RuntimeError, UnicodeDecodeError):
        pass
    finally:
        ws_manager.disconnect(websocket)
