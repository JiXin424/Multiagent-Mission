from __future__ import annotations

import json
import threading
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from engine.budget_tracker import BudgetTracker
from engine.config import load_config
from server.deps import get_state_manager

router = APIRouter(prefix="/api")

# Track running mission thread
_running_thread: threading.Thread | None = None
_mission_error: str | None = None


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


class RunRequest(BaseModel):
    goal: str
    auto_approve: bool = True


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


@router.post("/control/run")
def run_mission(req: RunRequest):
    global _running_thread, _mission_error

    if _running_thread is not None and _running_thread.is_alive():
        raise HTTPException(409, "A mission is already running")

    _mission_error = None
    workdir = _get_workdir()

    # Archive previous mission to history before clearing
    mission_dir = workdir / ".mission"
    if mission_dir.exists():
        _archive_mission(workdir, mission_dir)
        import shutil
        shutil.rmtree(mission_dir)

    def _run():
        global _running_thread, _mission_error
        try:
            from engine.mission_engine import MissionEngine
            engine = MissionEngine(workdir)
            engine.run(req.goal, auto_approve=req.auto_approve)
        except Exception as e:
            _mission_error = str(e)
        finally:
            _running_thread = None

    _running_thread = threading.Thread(target=_run, daemon=True)
    _running_thread.start()
    return {"status": "started", "goal": req.goal}


@router.get("/control/status")
def mission_run_status():
    global _running_thread, _mission_error
    return {
        "running": _running_thread is not None and _running_thread.is_alive(),
        "error": _mission_error,
    }


@router.post("/control/test-events")
def test_events():
    """Publish simulated agent events for testing the frontend."""
    import time
    from engine.event_bus import EventBus, AgentEvent

    bus = EventBus.get()

    def _publish():
        roles_data = [
            ("orchestrator", None, "Planning mission structure..."),
            ("worker", "F001", "Implementing Feature F001: Core module"),
            ("validator", "F001", "Validating Feature F001"),
        ]
        for role, fid, start_msg in roles_data:
            bus.publish(AgentEvent(type="agent_start", role=role, feature_id=fid, data=start_msg))
            for i in range(4):
                time.sleep(0.15)
                bus.publish(AgentEvent(type="agent_stdout", role=role, feature_id=fid,
                                       data=f"[{role}] Processing step {i+1}/4..."))
            bus.publish(AgentEvent(type="agent_end", role=role, feature_id=fid, data="exit_code=0"))
            time.sleep(0.3)

    threading.Thread(target=_publish, daemon=True).start()
    return {"status": "publishing"}


@router.post("/control/reset")
def reset_mission():
    """Clear all mission state and reset agent panels."""
    import shutil
    from engine.event_bus import EventBus, AgentEvent

    workdir = _get_workdir()
    mission_dir = workdir / ".mission"
    if mission_dir.exists():
        _archive_mission(workdir, mission_dir)
        shutil.rmtree(mission_dir)

    # Reset EventBus history
    bus = EventBus.get()
    with bus._lock:
        bus._history.clear()

    return {"status": "reset"}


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
                entry = json.loads(line)
                entry["role"] = role
                entries.append(entry)
            except (json.JSONDecodeError, ValueError):
                continue
    entries.sort(key=lambda e: e.get("timestamp", ""))
    return {"entries": entries[-100:]}


@router.get("/agent-config")
def get_agent_config():
    workdir = _get_workdir()
    config = load_config(workdir)
    settings_path = config.settings_path or str(workdir / ".claude" / "settings.local.json")
    if not Path(settings_path).exists():
        settings_path = "/code/Multiagent/.claude/settings.local.json"

    agent_config = {
        "roles": {},
        "tools": config.allowed_tools.split(",") if config.allowed_tools else [],
    }

    for role in ["orchestrator", "worker", "validator"]:
        model = config.get_model_for_role(role)
        role_config: dict = {"model": model, "skills": [], "mcp_servers": {}}

        # Try to read settings file
        settings = _read_settings(settings_path)
        if settings:
            role_config["skills"] = settings.get("skills", [])
            role_config["mcp_servers"] = settings.get("mcpServers", {})
            role_config["permissions"] = settings.get("permissions", {})

        agent_config["roles"][role] = role_config

    # Also list installed skills from .claude/skills/
    skills_dir = workdir / ".claude" / "skills"
    installed_skills = []
    if skills_dir.exists():
        for skill_dir in skills_dir.iterdir():
            if skill_dir.is_dir():
                skill_md = skill_dir / "SKILL.md"
                if skill_md.exists():
                    installed_skills.append({
                        "name": skill_dir.name,
                        "path": str(skill_dir),
                    })
    # Also check parent
    parent_skills = Path(workdir).parent / ".claude" / "skills"
    if parent_skills.exists():
        for skill_dir in parent_skills.iterdir():
            if skill_dir.is_dir() and not any(s["name"] == skill_dir.name for s in installed_skills):
                skill_md = skill_dir / "SKILL.md"
                if skill_md.exists():
                    installed_skills.append({
                        "name": skill_dir.name,
                        "path": str(skill_dir),
                    })

    agent_config["installed_skills"] = installed_skills
    return agent_config


def _read_settings(path: str) -> dict | None:
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None


# --- Mission History ---

HISTORY_FILE = ".mission_history.jsonl"


def _archive_mission(workdir: Path, mission_dir: Path) -> None:
    sm = get_state_manager(workdir)
    meta = sm.load_metadata()
    fl = sm.load_features()
    if meta is None:
        return

    features = []
    if fl:
        for f in fl.features:
            fd = f.model_dump()
            h = sm.load_handoff(f.id)
            v = sm.load_validation(f.id)
            if h:
                fd["handoff"] = h.model_dump()
            if v:
                fd["validation"] = v.model_dump()
            features.append(fd)

    contract = ""
    contract_path = mission_dir / "validation_contract.md"
    if contract_path.exists():
        contract = contract_path.read_text(encoding="utf-8")

    entry = {
        "id": meta.id,
        "goal": meta.goal,
        "status": meta.status,
        "created_at": meta.created_at,
        "features": features,
        "contract": contract,
    }

    history_path = workdir / HISTORY_FILE
    with open(history_path, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


@router.get("/history")
def get_history():
    workdir = _get_workdir()
    history_path = workdir / HISTORY_FILE
    if not history_path.exists():
        return {"missions": []}

    entries = []
    for line in history_path.read_text(encoding="utf-8").strip().split("\n"):
        if not line:
            continue
        try:
            entries.append(json.loads(line))
        except json.JSONDecodeError:
            continue

    entries.reverse()
    return {"missions": entries[:50]}
