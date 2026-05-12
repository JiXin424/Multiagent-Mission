import pytest
from pydantic import ValidationError
from engine.models import (
    Feature,
    FeatureStatus,
    FeatureList,
    HandoffReport,
    HandoffStatus,
    ValidationReport,
    Verdict,
    AssertionResult,
    MissionConfig,
    MissionMetadata,
)


class TestFeature:
    def test_feature_defaults(self):
        f = Feature(id="F001", title="Test", description="A test feature", order=1)
        assert f.status == FeatureStatus.PENDING
        assert f.depends_on == []
        assert f.retry_count == 0
        assert f.assigned_worker is None
        assert f.estimated_time_minutes == 60

    def test_feature_requires_id_title_description_order(self):
        with pytest.raises(ValidationError):
            Feature(id="F001")

    def test_feature_status_transition_valid(self):
        f = Feature(id="F001", title="T", description="D", order=1, status=FeatureStatus.IN_PROGRESS)
        assert f.status == FeatureStatus.IN_PROGRESS

    def test_feature_serialization_roundtrip(self):
        f = Feature(id="F001", title="Test", description="Desc", order=1, assertion_ids=["A001-1", "A001-2"])
        data = f.model_dump_json()
        f2 = Feature.model_validate_json(data)
        assert f2 == f


class TestFeatureList:
    def test_feature_list_holds_features(self):
        fl = FeatureList(
            mission_id="M001",
            features=[
                Feature(id="F001", title="A", description="D", order=1),
                Feature(id="F002", title="B", description="D", order=2, depends_on=["F001"]),
            ],
        )
        assert len(fl.features) == 2
        assert fl.features[1].depends_on == ["F001"]

    def test_feature_list_serialization_roundtrip(self):
        fl = FeatureList(
            mission_id="M001",
            features=[Feature(id="F001", title="A", description="D", order=1)],
        )
        data = fl.model_dump_json()
        fl2 = FeatureList.model_validate_json(data)
        assert fl2.mission_id == "M001"


class TestHandoffReport:
    def test_handoff_report_full(self):
        h = HandoffReport(
            feature_id="F001",
            worker_id="worker-abc",
            timestamp="2026-05-12T14:30:00Z",
            status=HandoffStatus.COMPLETED,
            implemented=["Added function X"],
            commands_run=[{"cmd": "npm test", "exit_code": 0}],
            procedures_followed=True,
        )
        assert h.status == HandoffStatus.COMPLETED
        assert len(h.implemented) == 1

    def test_handoff_report_requires_fields(self):
        with pytest.raises(ValidationError):
            HandoffReport(feature_id="F001")

    def test_handoff_report_completeness_check(self):
        h = HandoffReport(
            feature_id="F001",
            worker_id="w1",
            timestamp="2026-05-12T14:30:00Z",
            status=HandoffStatus.COMPLETED,
            implemented=["Did X"],
            commands_run=[{"cmd": "pytest", "exit_code": 0}],
            issues_discovered=[],
            procedures_followed=True,
        )
        assert h.is_complete is True

    def test_handoff_report_incomplete_when_empty_fields(self):
        h = HandoffReport(
            feature_id="F001",
            worker_id="w1",
            timestamp="2026-05-12T14:30:00Z",
            status=HandoffStatus.PARTIAL,
            implemented=[],
            commands_run=[],
            issues_discovered=[],
            procedures_followed=False,
        )
        assert h.is_complete is False


class TestValidationReport:
    def test_validation_report_pass(self):
        v = ValidationReport(
            feature_id="F001",
            validator_id="v1",
            timestamp="2026-05-12T15:00:00Z",
            verdict=Verdict.PASS,
            assertion_results=[
                AssertionResult(id="A1", description="Test", status="pass"),
            ],
            pass_rate=1.0,
            overall_assessment="All assertions pass",
        )
        assert v.verdict == Verdict.PASS
        assert v.pass_rate == 1.0

    def test_validation_report_verdict_inconsistent(self):
        v = ValidationReport(
            feature_id="F001",
            validator_id="v1",
            timestamp="2026-05-12T15:00:00Z",
            verdict=Verdict.PASS,
            assertion_results=[
                AssertionResult(id="A1", description="T", status="pass"),
                AssertionResult(id="A2", description="T", status="fail", evidence="Failed"),
            ],
            pass_rate=0.5,
            overall_assessment="Mixed results",
        )
        assert not v.is_verdict_consistent


class TestMissionConfig:
    def test_config_defaults(self):
        c = MissionConfig()
        assert c.model == "glm-5-turbo"
        assert c.max_retries == 3
        assert c.max_fix_ratio == 0.5
        assert c.workspace_mode == "standalone"
        assert c.budget_usd == 10.0

    def test_config_from_json(self):
        import json
        data = {"model": "opus", "max_retries": 5, "budget_usd": 50.0}
        c = MissionConfig.model_validate(data)
        assert c.model == "opus"
        assert c.max_retries == 5


class TestMissionMetadata:
    def test_metadata_defaults(self):
        m = MissionMetadata(id="M001", goal="Build X", created_at="2026-05-12T12:00:00Z")
        assert m.status == "created"
        assert m.approved is False
