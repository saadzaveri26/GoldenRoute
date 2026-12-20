from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect


class ConnectionManager:
    """Tracks active WebSocket connections and broadcasts JSON events."""

    def __init__(self) -> None:
        self.active: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active:
            self.active.remove(websocket)

    async def broadcast(self, message: dict[str, Any]) -> None:
        stale: list[WebSocket] = []
        for ws in self.active:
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
    await ws_manager.connect(websocket)
    sim = websocket.app.state.sim
    await websocket.send_json(sim.get_full_state_message())
    try:
        while True:
            msg = await websocket.receive_text()
            if msg.strip().lower() == "sync":
                await websocket.send_json(sim.get_full_state_message())
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
