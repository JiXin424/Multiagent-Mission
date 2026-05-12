from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from engine.models import BudgetEntry, LogEntry


class BudgetTracker:
    def __init__(self, mission_dir: Path) -> None:
        self.log_dir = mission_dir / ".mission" / "logs"
        self.log_dir.mkdir(parents=True, exist_ok=True)
        self._budget_path = mission_dir / ".mission" / "budget.json"

    def log_agent_result(
        self,
        role: str,
        feature_id: str | None,
        duration_seconds: float,
        exit_code: int,
        success: bool,
        detail: str | None = None,
    ) -> None:
        now = datetime.now(timezone.utc).isoformat()
        entry = LogEntry(
            timestamp=now,
            event="agent_complete",
            role=role,
            feature_id=feature_id,
            duration_seconds=duration_seconds,
            success=success,
            detail=detail,
        )
        self._append_log(role, entry)

        budget_entry = BudgetEntry(
            role=role,
            feature_id=feature_id,
            duration_seconds=duration_seconds,
            exit_code=exit_code,
            success=success,
        )
        self._update_budget(budget_entry)

    def log_event(self, event: str, detail: str | None = None) -> None:
        now = datetime.now(timezone.utc).isoformat()
        entry = LogEntry(
            timestamp=now,
            event=event,
            role="engine",
            detail=detail,
        )
        self._append_log("engine", entry)

    def get_summary(self) -> dict:
        data = self._read_budget()
        if not data:
            return {"entries": [], "total_seconds": 0.0, "agent_runs": 0}
        total = sum(e.get("duration_seconds", 0) for e in data)
        return {
            "entries": data,
            "total_seconds": total,
            "agent_runs": len(data),
        }

    def _append_log(self, role: str, entry: LogEntry) -> None:
        log_path = self.log_dir / f"{role}.jsonl"
        line = entry.model_dump_json() + "\n"
        with open(log_path, "a", encoding="utf-8") as f:
            f.write(line)

    def _update_budget(self, entry: BudgetEntry) -> None:
        data = self._read_budget()
        data.append(entry.model_dump())
        self._write_budget(data)

    def _read_budget(self) -> list[dict]:
        if not self._budget_path.exists():
            return []
        try:
            return json.loads(self._budget_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return []

    def _write_budget(self, data: list[dict]) -> None:
        tmp = self._budget_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        tmp.replace(self._budget_path)
