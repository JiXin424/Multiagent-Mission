from __future__ import annotations

import asyncio
import json
import time
from pathlib import Path

from fastapi import WebSocket

from server.deps import get_state_manager


class ConnectionManager:
    def __init__(self) -> None:
        self.connections: list[WebSocket] = []
        self._last_mtimes: dict[str, float] = {}
        self._watching = False

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.connections.append(ws)
        await self._send_state(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.connections:
            self.connections.remove(ws)

    async def _send_state(self, ws: WebSocket) -> None:
        data = self._build_state()
        if data:
            await ws.send_json(data)

    async def broadcast_state(self) -> None:
        data = self._build_state()
        if not data:
            return
        dead = []
        for ws in self.connections:
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    def _build_state(self) -> dict | None:
        from server.app import WORKDIR
        sm = get_state_manager(WORKDIR)
        meta = sm.load_metadata()
        fl = sm.load_features()
        if meta is None:
            return None

        features = [f.model_dump() for f in fl.features] if fl else []
        counts = {"completed": 0, "pending": 0, "in_progress": 0, "failed": 0, "blocked": 0}
        for f in features:
            s = f.get("status", "")
            if s in counts:
                counts[s] += 1

        return {
            "type": "state_update",
            "mission": meta.model_dump(),
            "features": features,
            "summary": {"total": len(features), **counts},
        }

    def detect_changes(self, workdir: Path) -> bool:
        mission_dir = workdir / ".mission"
        if not mission_dir.exists():
            return False
        changed = False
        for pattern in ["*.json", "validation_contract.md"]:
            for p in mission_dir.glob(pattern):
                key = str(p)
                try:
                    mt = p.stat().st_mtime
                except OSError:
                    continue
                if key not in self._last_mtimes or self._last_mtimes[key] < mt:
                    self._last_mtimes[key] = mt
                    changed = True
            for subdir in ["handoffs", "validations"]:
                for p in (mission_dir / subdir).glob("*.json"):
                    key = str(p)
                    try:
                        mt = p.stat().st_mtime
                    except OSError:
                        continue
                    if key not in self._last_mtimes or self._last_mtimes[key] < mt:
                        self._last_mtimes[key] = mt
                        changed = True
        return changed


manager = ConnectionManager()


async def file_watcher_loop(workdir: Path, interval: float = 1.0) -> None:
    while True:
        await asyncio.sleep(interval)
        if manager.detect_changes(workdir) and manager.connections:
            await manager.broadcast_state()
