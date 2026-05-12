"""端到端冒烟测试：验证 CLI 调用链正确，但不依赖 API 响应。"""
import pytest
from pathlib import Path
from unittest.mock import patch, MagicMock
from engine.mission_engine import MissionEngine
from engine.models import MissionConfig, Feature


class TestE2ESmoke:
    def test_cli_command_structure(self, mission_dir: Path):
        config = MissionConfig(model="sonnet")
        engine = MissionEngine(mission_dir, config)

        captured_cmds = []

        def capture_popen(cmd, **kwargs):
            captured_cmds.append(cmd)
            mock = MagicMock()
            mock.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
            mock.returncode = 0
            return mock

        with patch("subprocess.Popen", side_effect=capture_popen):
            engine.agent_mgr.launch_worker(
                Feature(id="F001", title="T", description="D", order=1)
            )

        assert len(captured_cmds) == 1
        cmd = captured_cmds[0]
        assert cmd[0] == "claude"
        assert "-p" in cmd
        assert "--append-system-prompt" in cmd
        assert "--model" in cmd
        assert "sonnet" in cmd
        assert "--output-format" in cmd
        assert "json" in cmd
        assert "--dangerously-skip-permissions" in cmd

    def test_mission_dir_structure_created(self, mission_dir: Path):
        from engine.state_manager import StateManager
        StateManager(mission_dir)

        assert (mission_dir / ".mission").is_dir()
        assert (mission_dir / ".mission" / "handoffs").is_dir()
        assert (mission_dir / ".mission" / "validations").is_dir()
        assert (mission_dir / ".mission" / "logs").is_dir()

    def test_full_file_roundtrip(self, mission_dir: Path):
        from engine.state_manager import StateManager
        from engine.models import (
            FeatureList, Feature, MissionMetadata,
            HandoffReport, HandoffStatus, CommandResult,
            ValidationReport, Verdict, AssertionResult,
        )

        sm = StateManager(mission_dir)

        sm.save_metadata(MissionMetadata(id="M001", goal="Test", created_at="2026-05-12T12:00:00Z"))
        assert sm.load_metadata().id == "M001"

        sm.save_features(FeatureList(mission_id="M001", features=[
            Feature(id="F001", title="T", description="D", order=1),
        ]))
        assert len(sm.load_features().features) == 1

        sm.save_handoff(HandoffReport(
            feature_id="F001", worker_id="w1", timestamp="t",
            status=HandoffStatus.COMPLETED, implemented=["X"],
            commands_run=[CommandResult(cmd="test", exit_code=0)],
            procedures_followed=True,
        ))
        assert sm.load_handoff("F001").status == HandoffStatus.COMPLETED

        sm.save_validation(ValidationReport(
            feature_id="F001", validator_id="v1", timestamp="t",
            verdict=Verdict.PASS,
            assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
            pass_rate=1.0, overall_assessment="Pass",
        ))
        assert sm.load_validation("F001").verdict == Verdict.PASS
