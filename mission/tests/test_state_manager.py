import json
import pytest
from pathlib import Path
from engine.state_manager import StateManager
from engine.models import (
    Feature, FeatureList, FeatureStatus,
    HandoffReport, HandoffStatus, CommandResult,
    ValidationReport, Verdict, AssertionResult,
    MissionMetadata,
)


@pytest.fixture
def sm(mission_dir: Path) -> StateManager:
    return StateManager(mission_dir)


class TestStateManagerInit:
    def test_init_creates_mission_dirs(self, mission_dir: Path):
        sm = StateManager(mission_dir)
        assert (mission_dir / ".mission").is_dir()
        assert (mission_dir / ".mission" / "handoffs").is_dir()
        assert (mission_dir / ".mission" / "validations").is_dir()
        assert (mission_dir / ".mission" / "logs").is_dir()


class TestMissionMetadata:
    def test_save_and_load_metadata(self, sm: StateManager):
        meta = MissionMetadata(
            id="M001", goal="Build API", created_at="2026-05-12T12:00:00Z"
        )
        sm.save_metadata(meta)
        loaded = sm.load_metadata()
        assert loaded.id == "M001"
        assert loaded.goal == "Build API"
        assert loaded.status == "created"

    def test_update_metadata_status(self, sm: StateManager):
        meta = MissionMetadata(
            id="M001", goal="Build API", created_at="2026-05-12T12:00:00Z"
        )
        sm.save_metadata(meta)
        sm.update_metadata_status("running", approved=True)
        loaded = sm.load_metadata()
        assert loaded.status == "running"
        assert loaded.approved is True


class TestFeatureList:
    def test_save_and_load_features(self, sm: StateManager):
        fl = FeatureList(
            mission_id="M001",
            features=[
                Feature(id="F001", title="Auth", description="Login flow", order=1),
                Feature(id="F002", title="DB", description="Database setup", order=2),
            ],
        )
        sm.save_features(fl)
        loaded = sm.load_features()
        assert len(loaded.features) == 2
        assert loaded.features[0].title == "Auth"

    def test_update_feature_status(self, sm: StateManager):
        fl = FeatureList(
            mission_id="M001",
            features=[Feature(id="F001", title="T", description="D", order=1)],
        )
        sm.save_features(fl)
        sm.update_feature_status("F001", FeatureStatus.IN_PROGRESS)
        loaded = sm.load_features()
        assert loaded.features[0].status == FeatureStatus.IN_PROGRESS

    def test_get_pending_features_ordered(self, sm: StateManager):
        fl = FeatureList(
            mission_id="M001",
            features=[
                Feature(id="F001", title="A", description="D", order=1, status=FeatureStatus.COMPLETED),
                Feature(id="F002", title="B", description="D", order=2),
                Feature(id="F003", title="C", description="D", order=3),
            ],
        )
        sm.save_features(fl)
        pending = sm.get_pending_features()
        assert len(pending) == 2
        assert pending[0].id == "F002"

    def test_increment_retry_count(self, sm: StateManager):
        fl = FeatureList(
            mission_id="M001",
            features=[Feature(id="F001", title="T", description="D", order=1)],
        )
        sm.save_features(fl)
        sm.increment_retry_count("F001")
        loaded = sm.load_features()
        assert loaded.features[0].retry_count == 1


class TestHandoff:
    def test_save_and_load_handoff(self, sm: StateManager):
        h = HandoffReport(
            feature_id="F001",
            worker_id="w1",
            timestamp="2026-05-12T14:30:00Z",
            status=HandoffStatus.COMPLETED,
            implemented=["Did X"],
            commands_run=[CommandResult(cmd="pytest", exit_code=0)],
            procedures_followed=True,
        )
        sm.save_handoff(h)
        loaded = sm.load_handoff("F001")
        assert loaded.feature_id == "F001"
        assert loaded.status == HandoffStatus.COMPLETED

    def test_load_nonexistent_handoff_returns_none(self, sm: StateManager):
        assert sm.load_handoff("F999") is None

    def test_handoff_file_path(self, sm: StateManager, mission_dir: Path):
        h = HandoffReport(
            feature_id="F001", worker_id="w1", timestamp="t",
            status=HandoffStatus.COMPLETED, implemented=["X"],
            commands_run=[CommandResult(cmd="t", exit_code=0)], procedures_followed=True,
        )
        sm.save_handoff(h)
        expected = mission_dir / ".mission" / "handoffs" / "F001_handoff.json"
        assert expected.exists()


class TestValidation:
    def test_save_and_load_validation(self, sm: StateManager):
        v = ValidationReport(
            feature_id="F001",
            validator_id="v1",
            timestamp="2026-05-12T15:00:00Z",
            verdict=Verdict.PASS,
            assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
            pass_rate=1.0,
            overall_assessment="All pass",
        )
        sm.save_validation(v)
        loaded = sm.load_validation("F001")
        assert loaded.verdict == Verdict.PASS
        assert loaded.pass_rate == 1.0

    def test_load_nonexistent_validation_returns_none(self, sm: StateManager):
        assert sm.load_validation("F999") is None


class TestAtomicWrite:
    def test_corrupted_file_returns_none(self, sm: StateManager, mission_dir: Path):
        fl = FeatureList(mission_id="M001", features=[])
        sm.save_features(fl)

        features_path = mission_dir / ".mission" / "features.json"
        features_path.write_text("{broken")
        assert sm.load_features() is None
