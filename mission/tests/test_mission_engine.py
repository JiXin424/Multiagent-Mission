import pytest
from pathlib import Path
from unittest.mock import MagicMock, patch
from engine.mission_engine import MissionEngine
from engine.models import (
    Feature, FeatureList, FeatureStatus,
    MissionConfig, MissionMetadata,
    HandoffReport, HandoffStatus, CommandResult,
    ValidationReport, Verdict, AssertionResult,
)


@pytest.fixture
def engine(mission_dir: Path) -> MissionEngine:
    config = MissionConfig(max_fix_ratio=1.0)
    return MissionEngine(mission_dir, config)


def _setup_approved_mission(engine: MissionEngine, features: list[Feature]) -> None:
    engine.state.save_metadata(MissionMetadata(
        id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
        status="approved", approved=True,
    ))
    engine.state.save_features(FeatureList(mission_id="M001", features=features))


class TestMissionEnginePlanning:
    @patch.object(MissionEngine, "_run_agent")
    def test_planning_phase_generates_artifacts(self, mock_run, engine: MissionEngine, mission_dir: Path):
        def fake_orchestrate(role, goal):
            engine.state.save_features(FeatureList(mission_id="M001", features=[
                Feature(id="F001", title="API", description="Build API", order=1),
            ]))
            return MagicMock(success=True, exit_code=0)

        mock_run.side_effect = fake_orchestrate

        engine.plan("Build a REST API")

        mock_run.assert_called_once()
        meta = engine.state.load_metadata()
        assert meta is not None
        assert meta.id.startswith("M")


class TestMissionEngineApproval:
    def test_approve_mission(self, engine: MissionEngine, mission_dir: Path):
        engine.state.save_metadata(MissionMetadata(
            id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
        ))
        engine.approve()
        meta = engine.state.load_metadata()
        assert meta.approved is True
        assert meta.status == "approved"

    def test_approve_without_metadata_raises(self, engine: MissionEngine):
        with pytest.raises(ValueError, match="No mission"):
            engine.approve()


class TestMissionEngineExecuteFeature:
    @patch.object(MissionEngine, "_run_agent")
    def test_execute_single_feature_pass(self, mock_run, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="Auth", description="Login", order=1),
        ])

        def fake_run(role, feature_or_goal):
            if role == "worker":
                engine.state.save_handoff(HandoffReport(
                    feature_id=feature_or_goal.id, worker_id="w1",
                    timestamp="2026-05-12T14:30:00Z", status=HandoffStatus.COMPLETED,
                    implemented=["Did it"], commands_run=[CommandResult(cmd="test", exit_code=0)],
                    procedures_followed=True,
                ))
            elif role == "validator":
                engine.state.save_validation(ValidationReport(
                    feature_id=feature_or_goal.id, validator_id="v1",
                    timestamp="2026-05-12T15:00:00Z", verdict=Verdict.PASS,
                    assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
                    pass_rate=1.0, overall_assessment="Pass",
                ))
            return MagicMock(success=True, exit_code=0)

        mock_run.side_effect = fake_run
        engine.execute()

        features = engine.state.load_features()
        assert features.features[0].status == FeatureStatus.COMPLETED

    @patch.object(MissionEngine, "_run_agent")
    def test_execute_feature_fail_then_fix(self, mock_run, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="Auth", description="Login", order=1),
        ])

        call_count = {"validator": 0}

        def fake_run(role, feature_or_goal):
            if role == "worker":
                engine.state.save_handoff(HandoffReport(
                    feature_id=feature_or_goal.id, worker_id="w1",
                    timestamp="2026-05-12T14:30:00Z",
                    status=HandoffStatus.COMPLETED,
                    implemented=["Did it"], commands_run=[CommandResult(cmd="test", exit_code=0)],
                    procedures_followed=True,
                ))
            elif role == "validator":
                call_count["validator"] += 1
                if call_count["validator"] == 1:
                    engine.state.save_validation(ValidationReport(
                        feature_id=feature_or_goal.id, validator_id="v1",
                        timestamp="2026-05-12T15:00:00Z", verdict=Verdict.FAIL,
                        assertion_results=[AssertionResult(id="A1", description="T", status="fail", evidence="Broken")],
                        pass_rate=0.0, overall_assessment="Fail",
                        fix_suggestions=["Fix the thing"],
                    ))
                else:
                    engine.state.save_validation(ValidationReport(
                        feature_id=feature_or_goal.id, validator_id="v2",
                        timestamp="2026-05-12T15:30:00Z", verdict=Verdict.PASS,
                        assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
                        pass_rate=1.0, overall_assessment="Pass after fix",
                    ))
            return MagicMock(success=True, exit_code=0)

        mock_run.side_effect = fake_run
        engine.execute()

        features = engine.state.load_features()
        completed = [f for f in features.features if f.status == FeatureStatus.COMPLETED]
        assert len(completed) >= 1

    @patch.object(MissionEngine, "_run_agent")
    def test_execute_feature_blocked_after_max_retries(self, mock_run, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="Auth", description="Login", order=1, retry_count=3),
        ])

        def fake_run(role, feature_or_goal):
            if role == "validator":
                engine.state.save_validation(ValidationReport(
                    feature_id=feature_or_goal.id, validator_id="v1",
                    timestamp="2026-05-12T15:00:00Z", verdict=Verdict.FAIL,
                    assertion_results=[], pass_rate=0.0, overall_assessment="Fail",
                ))
            elif role == "worker":
                engine.state.save_handoff(HandoffReport(
                    feature_id=feature_or_goal.id, worker_id="w1",
                    timestamp="2026-05-12T15:00:00Z", status=HandoffStatus.COMPLETED,
                    implemented=["X"], commands_run=[], procedures_followed=True,
                ))
            return MagicMock(success=True, exit_code=0)

        mock_run.side_effect = fake_run
        engine.execute()

        features = engine.state.load_features()
        blocked = [f for f in features.features if f.status == FeatureStatus.BLOCKED]
        assert len(blocked) >= 1

    @patch.object(MissionEngine, "_run_agent")
    def test_execute_skips_already_completed(self, mock_run, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="A", description="D", order=1, status=FeatureStatus.COMPLETED),
            Feature(id="F002", title="B", description="D", order=2),
        ])

        def fake_run(role, feature_or_goal):
            if role == "worker":
                engine.state.save_handoff(HandoffReport(
                    feature_id=feature_or_goal.id, worker_id="w1",
                    timestamp="2026-05-12T15:00:00Z", status=HandoffStatus.COMPLETED,
                    implemented=["X"], commands_run=[], procedures_followed=True,
                ))
            elif role == "validator":
                engine.state.save_validation(ValidationReport(
                    feature_id=feature_or_goal.id, validator_id="v1",
                    timestamp="2026-05-12T15:00:00Z", verdict=Verdict.PASS,
                    assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
                    pass_rate=1.0, overall_assessment="Pass",
                ))
            return MagicMock(success=True, exit_code=0)

        mock_run.side_effect = fake_run
        engine.execute()

        assert mock_run.call_count == 2  # 1 worker + 1 validator for F002 only


class TestMissionEngineRecovery:
    def test_resume_from_interrupted_mission(self, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="A", description="D", order=1, status=FeatureStatus.COMPLETED),
            Feature(id="F002", title="B", description="D", order=2, status=FeatureStatus.IN_PROGRESS),
            Feature(id="F003", title="C", description="D", order=3),
        ])

        engine._reset_in_progress_features()
        pending = engine.state.get_pending_features()
        assert len(pending) == 2
        assert pending[0].id == "F002"
