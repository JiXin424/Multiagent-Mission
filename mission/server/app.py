from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from server.routes import router
from server.websocket import manager, file_watcher_loop

WORKDIR: Path = Path(".").resolve()


@asynccontextmanager
async def lifespan(app: FastAPI):
    watcher = asyncio.create_task(file_watcher_loop(WORKDIR))
    yield
    watcher.cancel()


def create_app(workdir: Path | None = None) -> FastAPI:
    global WORKDIR
    if workdir:
        WORKDIR = workdir.resolve()

    app = FastAPI(title="Mission Control", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(router)

    @app.websocket("/ws")
    async def ws_endpoint(ws: WebSocket):
        await manager.connect(ws)
        try:
            while True:
                await ws.receive_text()
        except WebSocketDisconnect:
            manager.disconnect(ws)

    static_dir = Path(__file__).parent.parent / "web" / "dist"
    if static_dir.exists():
        app.mount("/", StaticFiles(directory=str(static_dir), html=True), name="static")

    return app
