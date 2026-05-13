import json
import pytest
from pathlib import Path
from fastapi.testclient import TestClient

from server.app import create_app, WORKDIR
from engine.state_manager import StateManager
from engine.models import (
    Feature, FeatureList, FeatureStatus,
    MissionMetadata, MissionConfig,
    HandoffReport, HandoffStatus, CommandResult,
    ValidationReport, Verdict, AssertionResult,
)


@pytest.fixture
def client(mission_dir: Path):
    app = create_app(mission_dir)
    return TestClient(app)


@pytest.fixture
def populated_client(client, mission_dir: Path):
    sm = StateManager(mission_dir)
    sm.save_metadata(MissionMetadata(
        id="M001", goal="Build project module", created_at="2026-05-12T12:00:00Z",
        status="running", approved=True,
    ))
    sm.save_features(FeatureList(mission_id="M001", features=[
        Feature(id="F001", title="Core module", description="Add/multiply", order=1,
                assertion_ids=["A001-1", "A001-2"]),
        Feature(id="F002", title="Tests", description="Test suite", order=2,
                depends_on=["F001"], status=FeatureStatus.COMPLETED),
    ]))
    sm.save_handoff(HandoffReport(
        feature_id="F002", worker_id="w1", timestamp="2026-05-12T14:30:00Z",
        status=HandoffStatus.COMPLETED, implemented=["Tests written"],
        commands_run=[CommandResult(cmd="pytest", exit_code=0)],
        procedures_followed=True, files_changed=["test_calc.py"],
    ))
    sm.save_validation(ValidationReport(
        feature_id="F002", validator_id="v1", timestamp="2026-05-12T15:00:00Z",
        verdict=Verdict.PASS,
        assertion_results=[AssertionResult(id="A001-1", description="Returns sum", status="pass")],
        pass_rate=1.0, overall_assessment="All pass",
    ))
    return client


class TestMissionAPI:
    def test_get_mission(self, populated_client):
        resp = populated_client.get("/api/mission")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == "M001"
        assert data["goal"] == "Build project module"
        assert data["status"] == "running"

    def test_get_mission_not_found(self, client):
        resp = client.get("/api/mission")
        assert resp.status_code == 404


class TestFeaturesAPI:
    def test_get_features(self, populated_client):
        resp = populated_client.get("/api/features")
        assert resp.status_code == 200
        data = resp.json()
        assert data["mission_id"] == "M001"
        assert len(data["features"]) == 2
        assert data["summary"]["total"] == 2
        assert data["summary"]["completed"] == 1

    def test_get_feature_detail(self, populated_client):
        resp = populated_client.get("/api/features/F002")
        assert resp.status_code == 200
        data = resp.json()
        assert data["feature"]["id"] == "F002"
        assert data["handoff"] is not None
        assert data["validation"]["verdict"] == "pass"

    def test_get_feature_detail_not_found(self, populated_client):
        resp = populated_client.get("/api/features/F999")
        assert resp.status_code == 404


class TestContractAPI:
    def test_get_contract(self, populated_client, mission_dir: Path):
        contract_path = mission_dir / ".mission" / "validation_contract.md"
        contract_path.write_text("## F001\n- A001-1: Must return 200")
        resp = populated_client.get("/api/contract")
        assert resp.status_code == 200
        assert "A001-1" in resp.json()["content"]

    def test_get_contract_not_found(self, populated_client):
        resp = populated_client.get("/api/contract")
        assert resp.status_code == 404


class TestControlAPI:
    def test_approve_mission(self, client, mission_dir: Path):
        sm = StateManager(mission_dir)
        sm.save_metadata(MissionMetadata(
            id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
        ))
        resp = client.post("/api/control/approve")
        assert resp.status_code == 200
        assert resp.json()["status"] == "approved"
        meta = sm.load_metadata()
        assert meta.approved is True

    def test_approve_already_approved(self, populated_client):
        resp = populated_client.post("/api/control/approve")
        assert resp.status_code == 200
        assert resp.json()["status"] == "already_approved"


class TestWebSocket:
    def test_websocket_sends_state(self, populated_client):
        with populated_client.websocket_connect("/ws") as ws:
            data = ws.receive_json()
            assert data["type"] == "state_update"
            assert data["mission"]["id"] == "M001"
            assert len(data["features"]) == 2
