"""集成测试：验证完整的 plan -> approve -> execute 流程（mock CLI）。"""
import pytest
from pathlib import Path
from unittest.mock import patch, MagicMock
from engine.mission_engine import MissionEngine
from engine.models import (
    Feature, FeatureList, FeatureStatus,
    MissionConfig, MissionMetadata,
    HandoffReport, HandoffStatus, CommandResult,
    ValidationReport, Verdict, AssertionResult,
)


class TestFullMissionFlow:
    @patch("engine.agent_manager.AgentManager._launch_agent")
    def test_two_features_both_pass(self, mock_launch, mission_dir: Path):
        config = MissionConfig(model="sonnet", max_retries=2, budget_usd=5.0, max_fix_ratio=1.0)
        engine = MissionEngine(mission_dir, config)

        # 手动设置已审批的 mission，跳过 plan 阶段
        engine.state.save_metadata(MissionMetadata(
            id="M001", goal="Build test API", created_at="2026-05-12T12:00:00Z",
            status="approved", approved=True,
        ))
        engine.state.save_features(FeatureList(mission_id="M001", features=[
            Feature(id="F001", title="Endpoint A", description="Create GET /a", order=1,
                    assertion_ids=["A001-1", "A001-2", "A001-3", "A001-4", "A001-5"]),
            Feature(id="F002", title="Endpoint B", description="Create GET /b", order=2,
                    depends_on=["F001"],
                    assertion_ids=["A002-1", "A002-2", "A002-3", "A002-4", "A002-5"]),
        ]))

        worker_call_count = 0

        def mock_launch_fn(system_prompt, user_prompt, timeout, role="worker"):
            nonlocal worker_call_count
            if "Task Assignment" in user_prompt:
                worker_call_count += 1
                fid = "F001" if "F001" in user_prompt else "F002"
                engine.state.save_handoff(HandoffReport(
                    feature_id=fid, worker_id=f"w-{worker_call_count}",
                    timestamp="2026-05-12T14:30:00Z", status=HandoffStatus.COMPLETED,
                    implemented=[f"Implemented {fid}"],
                    commands_run=[CommandResult(cmd="pytest", exit_code=0)],
                    procedures_followed=True,
                ))
            elif "Validation Assignment" in user_prompt:
                fid = "F001" if "F001" in user_prompt else "F002"
                engine.state.save_validation(ValidationReport(
                    feature_id=fid, validator_id=f"v-{fid}",
                    timestamp="2026-05-12T15:00:00Z", verdict=Verdict.PASS,
                    assertion_results=[
                        AssertionResult(id=f"A-{fid}-1", description="T", status="pass")
                    ],
                    pass_rate=1.0, overall_assessment="All pass",
                ))
            return MagicMock(success=True, exit_code=0, duration_seconds=30.0)

        mock_launch.side_effect = mock_launch_fn
        engine.execute()

        meta = engine.state.load_metadata()
        assert meta.status == "completed"

        fl = engine.state.load_features()
        assert len(fl.features) == 2
        assert all(f.status == FeatureStatus.COMPLETED for f in fl.features)

        for f in fl.features:
            h = engine.state.load_handoff(f.id)
            assert h is not None
            assert h.status == HandoffStatus.COMPLETED
            v = engine.state.load_validation(f.id)
            assert v is not None
            assert v.verdict == Verdict.PASS

        assert mock_launch.call_count == 4  # 2 workers + 2 validators

    @patch("engine.agent_manager.AgentManager._launch_agent")
    def test_feature_fail_then_fix_pass(self, mock_agent_launch, mission_dir: Path):
        config = MissionConfig(max_retries=3, max_fix_ratio=1.0)
        engine = MissionEngine(mission_dir, config)

        engine.state.save_metadata(MissionMetadata(
            id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
            status="approved", approved=True,
        ))
        engine.state.save_features(FeatureList(mission_id="M001", features=[
            Feature(id="F001", title="Endpoint", description="Create endpoint", order=1,
                    assertion_ids=["A001-1"]),
        ]))

        validator_call_count = 0

        def fake_launch(system_prompt, user_prompt, timeout, role="worker"):
            nonlocal validator_call_count
            if "Validation Assignment" in user_prompt:
                validator_call_count += 1
                if validator_call_count == 1:
                    engine.state.save_validation(ValidationReport(
                        feature_id="F001", validator_id="v1",
                        timestamp="2026-05-12T15:00:00Z", verdict=Verdict.FAIL,
                        assertion_results=[
                            AssertionResult(id="A001-1", description="T", status="fail", evidence="Broken"),
                        ],
                        pass_rate=0.0, overall_assessment="Fail",
                        fix_suggestions=["Fix the bug"],
                    ))
                else:
                    engine.state.save_validation(ValidationReport(
                        feature_id="F001", validator_id="v2",
                        timestamp="2026-05-12T15:30:00Z", verdict=Verdict.PASS,
                        assertion_results=[
                            AssertionResult(id="A001-1", description="T", status="pass"),
                        ],
                        pass_rate=1.0, overall_assessment="Fixed",
                    ))
            elif "Task Assignment" in user_prompt:
                engine.state.save_handoff(HandoffReport(
                    feature_id="F001", worker_id="w1",
                    timestamp="2026-05-12T14:30:00Z", status=HandoffStatus.COMPLETED,
                    implemented=["Did it"], commands_run=[CommandResult(cmd="test", exit_code=0)],
                    procedures_followed=True,
                ))
            return MagicMock(success=True, exit_code=0, duration_seconds=20.0)

        mock_agent_launch.side_effect = fake_launch
        engine.execute()

        meta = engine.state.load_metadata()
        assert meta.status == "completed"

        fl = engine.state.load_features()
        assert fl.features[0].status == FeatureStatus.COMPLETED
        assert fl.features[0].retry_count >= 1
