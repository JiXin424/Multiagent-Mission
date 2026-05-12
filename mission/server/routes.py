from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pathlib import Path
from pydantic import BaseModel

from engine.budget_tracker import BudgetTracker
from server.deps import get_state_manager

router = APIRouter(prefix="/api")


class FeatureSummary(BaseModel):
    total: int
    completed: int
    pending: int
    in_progress: int
    failed: int
    blocked: int


class FeatureListResponse(BaseModel):
    mission_id: str
    features: list[dict]
    summary: FeatureSummary


def _get_workdir() -> Path:
    from server.app import WORKDIR
    return WORKDIR


@router.get("/mission")
def get_mission():
    sm = get_state_manager(_get_workdir())
    meta = sm.load_metadata()
    if meta is None:
        raise HTTPException(404, "No mission found")
    return meta.model_dump()


@router.get("/features", response_model=FeatureListResponse)
def get_features():
    sm = get_state_manager(_get_workdir())
    fl = sm.load_features()
    if fl is None:
        raise HTTPException(404, "No features found")
    features = [f.model_dump() for f in fl.features]
    counts = {"completed": 0, "pending": 0, "in_progress": 0, "failed": 0, "blocked": 0}
    for f in fl.features:
        s = f.status.value
        if s in counts:
            counts[s] += 1
    return FeatureListResponse(
        mission_id=fl.mission_id,
        features=features,
        summary=FeatureSummary(
            total=len(fl.features),
            completed=counts["completed"],
            pending=counts["pending"],
            in_progress=counts["in_progress"],
            failed=counts["failed"],
            blocked=counts["blocked"],
        ),
    )


@router.get("/features/{feature_id}")
def get_feature_detail(feature_id: str):
    sm = get_state_manager(_get_workdir())
    fl = sm.load_features()
    if fl is None:
        raise HTTPException(404, "No features found")
    feature = None
    for f in fl.features:
        if f.id == feature_id:
            feature = f
            break
    if feature is None:
        raise HTTPException(404, f"Feature {feature_id} not found")

    handoff = sm.load_handoff(feature_id)
    validation = sm.load_validation(feature_id)

    return {
        "feature": feature.model_dump(),
        "handoff": handoff.model_dump() if handoff else None,
        "validation": validation.model_dump() if validation else None,
    }


@router.get("/contract")
def get_contract():
    sm = get_state_manager(_get_workdir())
    contract_path = sm.mission_dir / "validation_contract.md"
    if not contract_path.exists():
        raise HTTPException(404, "No validation contract found")
    return {"content": contract_path.read_text(encoding="utf-8")}


@router.post("/control/approve")
def approve_mission():
    sm = get_state_manager(_get_workdir())
    meta = sm.load_metadata()
    if meta is None:
        raise HTTPException(404, "No mission to approve")
    if meta.approved:
        return {"status": "already_approved"}
    sm.update_metadata_status("approved", approved=True)
    return {"status": "approved"}


@router.get("/budget")
def get_budget():
    workdir = _get_workdir()
    tracker = BudgetTracker(workdir)
    return tracker.get_summary()


@router.get("/logs")
def get_logs():
    workdir = _get_workdir()
    logs_dir = workdir / ".mission" / "logs"
    if not logs_dir.exists():
        return {"entries": []}
    entries = []
    for log_file in sorted(logs_dir.glob("*.jsonl")):
        role = log_file.stem
        for line in log_file.read_text(encoding="utf-8").strip().split("\n"):
            if not line:
                continue
            try:
                import json
                entry = json.loads(line)
                entry["role"] = role
                entries.append(entry)
            except (json.JSONDecodeError, ValueError):
                continue
    entries.sort(key=lambda e: e.get("timestamp", ""))
    return {"entries": entries[-100:]}
