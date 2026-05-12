"""Tests for Phase 2 and Phase 4 features: budget tracker, logging, multi-model, retry context."""
import json
import pytest
from pathlib import Path
from unittest.mock import MagicMock, patch
from engine.budget_tracker import BudgetTracker
from engine.mission_engine import MissionEngine
from engine.models import (
    Feature, FeatureList, FeatureStatus,
    MissionConfig, MissionMetadata,
    HandoffReport, HandoffStatus, CommandResult,
    ValidationReport, Verdict, AssertionResult,
)


@pytest.fixture
def tracker(mission_dir: Path) -> BudgetTracker:
    return BudgetTracker(mission_dir)


class TestBudgetTracker:
    def test_log_agent_result_creates_log_file(self, tracker: BudgetTracker, mission_dir: Path):
        tracker.log_agent_result(
            role="worker", feature_id="F001",
            duration_seconds=30.5, exit_code=0, success=True,
        )
        log_path = mission_dir / ".mission" / "logs" / "worker.jsonl"
        assert log_path.exists()
        line = log_path.read_text().strip()
        entry = json.loads(line)
        assert entry["event"] == "agent_complete"
        assert entry["role"] == "worker"
        assert entry["feature_id"] == "F001"
        assert entry["success"] is True

    def test_log_event_creates_engine_log(self, tracker: BudgetTracker, mission_dir: Path):
        tracker.log_event("mission_started", "Goal: Build X")
        log_path = mission_dir / ".mission" / "logs" / "engine.jsonl"
        assert log_path.exists()
        entry = json.loads(log_path.read_text().strip())
        assert entry["event"] == "mission_started"
        assert entry["detail"] == "Goal: Build X"

    def test_get_summary_empty(self, tracker: BudgetTracker):
        summary = tracker.get_summary()
        assert summary["total_seconds"] == 0.0
        assert summary["agent_runs"] == 0

    def test_get_summary_accumulates(self, tracker: BudgetTracker):
        tracker.log_agent_result("worker", "F001", 30.0, 0, True)
        tracker.log_agent_result("validator", "F001", 15.0, 0, True)
        summary = tracker.get_summary()
        assert summary["agent_runs"] == 2
        assert abs(summary["total_seconds"] - 45.0) < 0.01

    def test_multiple_entries_in_jsonl(self, tracker: BudgetTracker, mission_dir: Path):
        tracker.log_agent_result("worker", "F001", 30.0, 0, True)
        tracker.log_agent_result("worker", "F002", 25.0, 0, True)
        lines = (mission_dir / ".mission" / "logs" / "worker.jsonl").read_text().strip().split("\n")
        assert len(lines) == 2


class TestMultiModelConfig:
    def test_role_models_default_empty(self):
        config = MissionConfig()
        assert config.role_models == {}
        assert config.get_model_for_role("worker") == config.model

    def test_role_models_override(self):
        config = MissionConfig(
            model="glm-5-turbo",
            role_models={"orchestrator": "glm-5-turbo", "worker": "glm-5-flash", "validator": "glm-5-turbo"},
        )
        assert config.get_model_for_role("worker") == "glm-5-flash"
        assert config.get_model_for_role("orchestrator") == "glm-5-turbo"
        assert config.get_model_for_role("validator") == "glm-5-turbo"

    def test_role_models_fallback_to_default(self):
        config = MissionConfig(model="glm-5-turbo", role_models={"worker": "glm-5-flash"})
        assert config.get_model_for_role("validator") == "glm-5-turbo"

    def test_role_models_from_json(self):
        data = {"model": "glm-5-turbo", "role_models": {"worker": "glm-5-flash"}}
        config = MissionConfig.model_validate(data)
        assert config.get_model_for_role("worker") == "glm-5-flash"

    def test_allowed_tools_config(self):
        config = MissionConfig(allowed_tools="Bash,Read,Write")
        assert "Bash" in config.allowed_tools

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_uses_role_model(self, mock_popen, mission_dir: Path):
        config = MissionConfig(
            model="glm-5-turbo",
            role_models={"worker": "glm-5-flash"},
        )
        from engine.agent_manager import AgentManager
        mgr = AgentManager(mission_dir, config)

        mock_proc = MagicMock()
        mock_proc.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
        mock_proc.returncode = 0
        mock_popen.return_value = mock_proc

        mgr.launch_worker(Feature(id="F001", title="T", description="D", order=1))
        cmd_args = mock_popen.call_args[0][0]
        model_idx = cmd_args.index("--model")
        assert cmd_args[model_idx + 1] == "glm-5-flash"

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_validator_uses_default_model(self, mock_popen, mission_dir: Path):
        config = MissionConfig(
            model="glm-5-turbo",
            role_models={"worker": "glm-5-flash"},
        )
        from engine.agent_manager import AgentManager
        mgr = AgentManager(mission_dir, config)

        mock_proc = MagicMock()
        mock_proc.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
        mock_proc.returncode = 0
        mock_popen.return_value = mock_proc

        mgr.launch_validator(Feature(id="F001", title="T", description="D", order=1))
        cmd_args = mock_popen.call_args[0][0]
        model_idx = cmd_args.index("--model")
        assert cmd_args[model_idx + 1] == "glm-5-turbo"


class TestRetryWithContext:
    def test_worker_prompt_includes_validation_on_retry(self, mission_dir: Path):
        config = MissionConfig()
        from engine.agent_manager import AgentManager
        mgr = AgentManager(mission_dir, config)

        # Create a previous validation report
        validation = ValidationReport(
            feature_id="F001", validator_id="v1",
            timestamp="2026-05-12T15:00:00Z", verdict=Verdict.FAIL,
            assertion_results=[
                AssertionResult(id="A1", description="Must return 200", status="fail", evidence="Got 500"),
            ],
            pass_rate=0.0, overall_assessment="Fail",
            fix_suggestions=["Fix the handler"],
        )
        (mission_dir / ".mission" / "validations" / "F001_validation.json").write_text(
            validation.model_dump_json(indent=2)
        )

        # Create a previous handoff
        handoff = HandoffReport(
            feature_id="F001", worker_id="w1", timestamp="t",
            status=HandoffStatus.COMPLETED, implemented=["Did X"],
            commands_run=[CommandResult(cmd="test", exit_code=0)],
            procedures_followed=True,
        )
        (mission_dir / ".mission" / "handoffs" / "F001_handoff.json").write_text(
            handoff.model_dump_json(indent=2)
        )

        feature = Feature(id="F001", title="T", description="D", order=1, retry_count=1)
        prompt = mgr.build_worker_prompt(feature)

        assert "Previous Validation Report" in prompt
        assert "fix these issues" in prompt
        assert "Previous Handoff" in prompt
        assert "Got 500" in prompt
        assert "Fix the handler" in prompt

    def test_worker_prompt_no_validation_on_first_try(self, mission_dir: Path):
        config = MissionConfig()
        from engine.agent_manager import AgentManager
        mgr = AgentManager(mission_dir, config)

        feature = Feature(id="F001", title="T", description="D", order=1)
        prompt = mgr.build_worker_prompt(feature)

        assert "Previous Validation Report" not in prompt
        assert "Previous Handoff" not in prompt


class TestEngineLogging:
    @patch.object(MissionEngine, "_run_agent")
    def test_planning_logs_events(self, mock_run, mission_dir: Path):
        mock_run.return_value = MagicMock(success=True, exit_code=0, duration_seconds=5.0,
                                          stderr="")
        # Mock features.json creation
        (mission_dir / ".mission" / "features.json").write_text(json.dumps({
            "mission_id": "M001", "features": [],
        }))

        engine = MissionEngine(mission_dir)
        engine.plan("Build X")

        log_path = mission_dir / ".mission" / "logs" / "engine.jsonl"
        assert log_path.exists()
        lines = log_path.read_text().strip().split("\n")
        events = [json.loads(l)["event"] for l in lines]
        assert "planning_started" in events
        assert "planning_completed" in events

    @patch("engine.agent_manager.AgentManager._launch_agent")
    def test_execution_logs_agent_results(self, mock_launch, mission_dir: Path):
        engine = MissionEngine(mission_dir)
        engine.state.save_metadata(MissionMetadata(
            id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
            status="approved", approved=True,
        ))
        engine.state.save_features(FeatureList(mission_id="M001", features=[
            Feature(id="F001", title="T", description="D", order=1),
        ]))

        def fake_launch(system_prompt, user_prompt, timeout, role="worker"):
            if "Task Assignment" in user_prompt:
                engine.state.save_handoff(HandoffReport(
                    feature_id="F001", worker_id="w1", timestamp="t",
                    status=HandoffStatus.COMPLETED, implemented=["X"],
                    commands_run=[CommandResult(cmd="test", exit_code=0)],
                    procedures_followed=True,
                ))
            elif "Validation Assignment" in user_prompt:
                engine.state.save_validation(ValidationReport(
                    feature_id="F001", validator_id="v1", timestamp="t",
                    verdict=Verdict.PASS,
                    assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
                    pass_rate=1.0, overall_assessment="Pass",
                ))
            return MagicMock(success=True, exit_code=0, duration_seconds=10.0)

        mock_launch.side_effect = fake_launch
        engine.execute()

        worker_log = mission_dir / ".mission" / "logs" / "worker.jsonl"
        validator_log = mission_dir / ".mission" / "logs" / "validator.jsonl"
        assert worker_log.exists()
        assert validator_log.exists()

        budget_path = mission_dir / ".mission" / "budget.json"
        assert budget_path.exists()
        budget = json.loads(budget_path.read_text())
        assert len(budget) == 2  # worker + validator
