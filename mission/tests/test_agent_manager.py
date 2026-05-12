import pytest
import subprocess
from pathlib import Path
from unittest.mock import patch, MagicMock
from engine.agent_manager import AgentManager, AgentResult
from engine.models import Feature, FeatureStatus, MissionConfig


@pytest.fixture
def agent_mgr(mission_dir: Path) -> AgentManager:
    config = MissionConfig()
    return AgentManager(mission_dir, config)


class TestAgentResult:
    def test_success_result(self):
        r = AgentResult(exit_code=0, stdout="done", stderr="", duration_seconds=30.5)
        assert r.success is True
        assert r.duration_seconds == 30.5

    def test_failure_result(self):
        r = AgentResult(exit_code=1, stdout="", stderr="error", duration_seconds=5.0)
        assert r.success is False


class TestAgentManagerBuildPrompt:
    def test_worker_prompt_includes_feature_context(self, agent_mgr: AgentManager, mission_dir: Path):
        contract_path = mission_dir / ".mission" / "validation_contract.md"
        contract_path.write_text("## F001 Assertions\n- A001-1: Must return 200\n- A001-2: Must validate input")

        feature = Feature(
            id="F001", title="Auth API", description="Implement login endpoint",
            order=1, status=FeatureStatus.IN_PROGRESS,
            assertion_ids=["A001-1", "A001-2"],
        )
        prompt = agent_mgr.build_worker_prompt(feature)
        assert "F001" in prompt
        assert "Auth API" in prompt
        assert "login endpoint" in prompt
        assert "A001-1" in prompt
        assert ".mission/handoffs/F001_handoff.json" in prompt

    def test_validator_prompt_includes_contract(self, agent_mgr: AgentManager, mission_dir: Path):
        contract_path = mission_dir / ".mission" / "validation_contract.md"
        contract_path.write_text("## F001 Assertions\n- A001-1: Must return 200\n- A001-2: Must validate input")

        feature = Feature(id="F001", title="T", description="D", order=1, assertion_ids=["A001-1", "A001-2"])
        prompt = agent_mgr.build_validator_prompt(feature)
        assert "A001-1" in prompt
        assert "Must return 200" in prompt
        assert ".mission/validations/F001_validation.json" in prompt

    def test_orchestrator_prompt_includes_goal(self, agent_mgr: AgentManager):
        prompt = agent_mgr.build_orchestrator_prompt("Build a REST API with user authentication")
        assert "REST API" in prompt
        assert "user authentication" in prompt
        assert "features.json" in prompt
        assert "validation_contract.md" in prompt


class TestAgentManagerLaunch:
    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_worker_calls_claude_cli(self, mock_popen, agent_mgr: AgentManager):
        mock_proc = MagicMock()
        mock_proc.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
        mock_proc.returncode = 0
        mock_popen.return_value = mock_proc

        feature = Feature(id="F001", title="T", description="D", order=1)
        result = agent_mgr.launch_worker(feature)

        assert result.success is True
        mock_popen.assert_called_once()
        cmd_args = mock_popen.call_args[0][0]
        assert "claude" in cmd_args[0]
        assert "-p" in cmd_args
        assert "--append-system-prompt" in cmd_args

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_validator_calls_claude_cli(self, mock_popen, agent_mgr: AgentManager):
        mock_proc = MagicMock()
        mock_proc.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
        mock_proc.returncode = 0
        mock_popen.return_value = mock_proc

        feature = Feature(id="F001", title="T", description="D", order=1)
        result = agent_mgr.launch_validator(feature)

        assert result.success is True

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_timeout_kills_process(self, mock_popen, agent_mgr: AgentManager):
        mock_proc = MagicMock()
        mock_proc.communicate.side_effect = [
            subprocess.TimeoutExpired(cmd="claude", timeout=90),
            (b"", b""),  # Second call after kill() succeeds
        ]
        mock_popen.return_value = mock_proc

        feature = Feature(id="F001", title="T", description="D", order=1, estimated_time_minutes=1)
        result = agent_mgr.launch_worker(feature)

        assert result.success is False
        mock_proc.kill.assert_called()

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_uses_configured_model(self, mock_popen, agent_mgr: AgentManager):
        mock_proc = MagicMock()
        mock_proc.communicate.return_value = (b"output", b"")
        mock_proc.returncode = 0
        mock_popen.return_value = mock_proc

        feature = Feature(id="F001", title="T", description="D", order=1)
        agent_mgr.launch_worker(feature)

        cmd_args = mock_popen.call_args[0][0]
        assert "--model" in cmd_args


class TestAgentManagerPromptTemplate:
    def test_loads_prompt_from_file(self, agent_mgr: AgentManager, mission_dir: Path):
        prompts_dir = mission_dir / "prompts"
        prompts_dir.mkdir(exist_ok=True)
        (prompts_dir / "worker.md").write_text("# Worker Role\nYou implement features.")

        content = agent_mgr.load_prompt_template("worker")
        assert "Worker Role" in content
        assert "implement features" in content

    def test_missing_prompt_returns_fallback(self, agent_mgr: AgentManager):
        content = agent_mgr.load_prompt_template("nonexistent_role")
        assert len(content) > 0
