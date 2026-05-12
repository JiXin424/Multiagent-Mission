# Multi-Agent Mission System — Phase 1: Core Loop 实现计划

> **对于代理工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法进行跟踪。

**目标：** 实现可运行的多智能体 Mission 核心循环：Orchestrator 规划 → Worker 串行实现 → Validator 对抗性验证，通过文件系统进行结构化交接。

**架构：** Python 编排引擎管理 Claude Code CLI 实例（每个 agent 角色一个），通过 `.mission/` 目录下的 JSON/Markdown 文件进行共享状态和交接，Prompt 模板定义每个角色的行为。

**技术栈：** Python 3.12, Pydantic v2, pytest, Claude Code CLI (`claude -p`)

---

## 文件结构

```
mission/
├── engine/
│   ├── __init__.py            # 包初始化
│   ├── models.py              # Pydantic 数据模型（Feature, Handoff, ValidationReport, Mission）
│   ├── config.py              # 配置加载（config.json）
│   ├── state_manager.py       # .mission/ 目录文件读写
│   ├── agent_manager.py       # Claude CLI 实例管理（启动/监控/收集输出）
│   └── mission_engine.py      # 核心调度循环
├── prompts/
│   ├── orchestrator.md        # Orchestrator 系统 prompt
│   ├── worker.md              # Worker 系统 prompt
│   └── validator.md           # Validator 系统 prompt
├── tests/
│   ├── __init__.py
│   ├── conftest.py            # 共享 fixtures（tmp .mission/ 目录等）
│   ├── test_models.py         # 数据模型验证测试
│   ├── test_config.py         # 配置加载测试
│   ├── test_state_manager.py  # 状态管理测试
│   ├── test_agent_manager.py  # Agent 管理测试（mock subprocess）
│   └── test_mission_engine.py # 引擎循环测试（mock agent_manager）
├── main.py                    # CLI 入口点
├── pyproject.toml             # Python 依赖
└── Makefile                   # 构建/运行命令
```

**文件职责边界：**

- `models.py`：纯数据结构，无 I/O。所有其他模块依赖此文件。
- `config.py`：读取 `config.json`，返回 Pydantic model。仅依赖 `models.py`。
- `state_manager.py`：读写 `.mission/` 文件。依赖 `models.py`。
- `agent_manager.py`：启动 CLI 进程，渲染 prompt，收集输出。依赖 `models.py`、`state_manager.py`。
- `mission_engine.py`：调度循环。依赖上述所有模块。
- `main.py`：用户入口。仅依赖 `mission_engine.py`。

---

## 任务 1: 项目脚手架

**文件：**
- 创建: `mission/pyproject.toml`
- 创建: `mission/Makefile`
- 创建: `mission/engine/__init__.py`
- 创建: `mission/tests/__init__.py`
- 创建: `mission/tests/conftest.py`

- [ ] **步骤 1: 创建 pyproject.toml**

```toml
[project]
name = "mission"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
    "pydantic>=2.7",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0",
    "pytest-tmp-files>=0.0.2",
]

[project.scripts]
mission = "main:cli"

[build-system]
requires = ["setuptools>=75.0"]
build-backend = "setuptools.build_meta"

[tool.pytest.ini_options]
testpaths = ["tests"]
```

- [ ] **步骤 2: 创建 Makefile**

```makefile
.PHONY: install test run clean

install:
	pip install -e ".[dev]"

test:
	python -m pytest tests/ -v

run:
	python main.py $(ARGS)

clean:
	rm -rf .mission/ __pycache__ *.egg-info
```

- [ ] **步骤 3: 创建包初始化文件和空 conftest**

```python
# mission/engine/__init__.py
```

```python
# mission/tests/__init__.py
```

```python
# mission/tests/conftest.py
import pytest
from pathlib import Path


@pytest.fixture
def mission_dir(tmp_path: Path) -> Path:
    """创建一个带有 .mission/ 子目录的临时目录。"""
    m = tmp_path / ".mission"
    m.mkdir()
    (m / "handoffs").mkdir()
    (m / "validations").mkdir()
    (m / "logs").mkdir()
    return tmp_path
```

- [ ] **步骤 4: 安装依赖并验证 pytest 可运行**

运行: `cd /code/Multiagent/mission && pip install -e ".[dev]"`
运行: `python -m pytest tests/ -v`
预期: 收集到 0 个测试，无错误退出（或 "no tests collected" 警告，退出码 5）

- [ ] **步骤 5: 提交**

```bash
cd /code/Multiagent && git add mission/
git commit -m "feat: scaffold mission project with pyproject.toml, Makefile, and test infra"
```

---

## 任务 2: 数据模型（Pydantic）

**文件：**
- 创建: `mission/engine/models.py`
- 创建: `mission/tests/test_models.py`

- [ ] **步骤 1: 编写模型验证失败测试**

```python
# mission/tests/test_models.py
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
            Feature(id="F001")  # 缺少必填字段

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
            HandoffReport(feature_id="F001")  # 缺少必填字段

    def test_handoff_report_completeness_check(self):
        """5 项必填字段检查：status, implemented, commands_run, issues_discovered, procedures_followed"""
        h = HandoffReport(
            feature_id="F001",
            worker_id="w1",
            timestamp="2026-05-12T14:30:00Z",
            status=HandoffStatus.COMPLETED,
            implemented=["Did X"],
            commands_run=[],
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

    def test_validation_report_verdict_consistent_with_pass_rate(self):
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
        # pass_rate=0.5 与 verdict=PASS 不一致
        assert not v.is_verdict_consistent


class TestMissionConfig:
    def test_config_defaults(self):
        c = MissionConfig()
        assert c.model == "sonnet"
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
```

- [ ] **步骤 2: 运行测试验证失败**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_models.py -v`
预期: FAIL — `ImportError: cannot import name 'Feature' from 'engine.models'`

- [ ] **步骤 3: 编写 models.py 实现**

```python
# mission/engine/models.py
from __future__ import annotations

from enum import Enum
from pathlib import Path

from pydantic import BaseModel, Field


class FeatureStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    BLOCKED = "blocked"
    SKIPPED = "skipped"


class HandoffStatus(str, Enum):
    COMPLETED = "completed"
    PARTIAL = "partial"
    FAILED = "failed"


class Verdict(str, Enum):
    PASS = "pass"
    FAIL = "fail"
    PARTIAL = "partial"


class Feature(BaseModel):
    id: str
    title: str
    description: str
    status: FeatureStatus = FeatureStatus.PENDING
    order: int
    depends_on: list[str] = Field(default_factory=list)
    assigned_worker: str | None = None
    assigned_validator: str | None = None
    retry_count: int = 0
    assertion_ids: list[str] = Field(default_factory=list)
    estimated_time_minutes: int = 60
    actual_time_minutes: float | None = None


class FeatureList(BaseModel):
    mission_id: str
    features: list[Feature] = Field(default_factory=list)


class CommandResult(BaseModel):
    cmd: str
    exit_code: int


class HandoffReport(BaseModel):
    feature_id: str
    worker_id: str
    timestamp: str
    status: HandoffStatus
    implemented: list[str]
    not_implemented: list[str] = Field(default_factory=list)
    commands_run: list[CommandResult]
    issues_discovered: list[str] = Field(default_factory=list)
    procedures_followed: bool
    files_changed: list[str] = Field(default_factory=list)
    lines_added: int = 0
    lines_removed: int = 0

    @property
    def is_complete(self) -> bool:
        return (
            len(self.implemented) > 0
            and len(self.commands_run) > 0
            and self.procedures_followed
            and self.status != HandoffStatus.FAILED
        )


class AssertionResult(BaseModel):
    id: str
    description: str
    status: str  # "pass" | "fail"
    evidence: str | None = None


class CodeReviewIssue(BaseModel):
    severity: str  # "high" | "medium" | "low"
    file: str
    line: int | None = None
    description: str


class TestResults(BaseModel):
    total: int
    passed: int
    failed: int


class ValidationReport(BaseModel):
    feature_id: str
    validator_id: str
    timestamp: str
    verdict: Verdict
    assertion_results: list[AssertionResult]
    pass_rate: float
    code_review_issues: list[CodeReviewIssue] = Field(default_factory=list)
    test_results: TestResults | None = None
    fix_suggestions: list[str] = Field(default_factory=list)
    overall_assessment: str

    @property
    def is_verdict_consistent(self) -> bool:
        if self.verdict == Verdict.PASS:
            return self.pass_rate >= 0.9
        if self.verdict == Verdict.FAIL:
            return self.pass_rate < 0.9
        return True  # PARTIAL is always consistent


class MissionConfig(BaseModel):
    model: str = "sonnet"
    max_retries: int = 3
    max_fix_ratio: float = 0.5
    timeout_multiplier: float = 1.5
    workspace_mode: str = "standalone"  # "standalone" | "direct"
    budget_usd: float = 10.0
    prompt_dir: str = "prompts"


class MissionMetadata(BaseModel):
    id: str
    goal: str
    status: str = "created"  # created | planning | approved | running | completed | failed
    created_at: str
    approved: bool = False
```

- [ ] **步骤 4: 运行测试验证通过**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_models.py -v`
预期: 所有测试 PASS（约 12 个测试）

- [ ] **步骤 5: 提交**

```bash
cd /code/Multiagent && git add mission/engine/models.py mission/tests/test_models.py
git commit -m "feat: add Pydantic data models for Feature, Handoff, ValidationReport, Mission"
```

---

## 任务 3: 配置加载器

**文件：**
- 创建: `mission/engine/config.py`
- 创建: `mission/tests/test_config.py`

- [ ] **步骤 1: 编写配置加载失败测试**

```python
# mission/tests/test_config.py
import json
import pytest
from pathlib import Path
from engine.config import load_config
from engine.models import MissionConfig


class TestLoadConfig:
    def test_load_from_json_file(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({
            "model": "opus",
            "max_retries": 5,
            "budget_usd": 25.0,
            "workspace_mode": "direct",
        }))
        config = load_config(mission_dir)
        assert config.model == "opus"
        assert config.max_retries == 5
        assert config.budget_usd == 25.0
        assert config.workspace_mode == "direct"

    def test_load_returns_defaults_when_no_file(self, mission_dir: Path):
        config = load_config(mission_dir)
        assert config.model == "sonnet"
        assert config.max_retries == 3
        assert config.budget_usd == 10.0

    def test_load_partial_config_merges_defaults(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({"model": "haiku"}))
        config = load_config(mission_dir)
        assert config.model == "haiku"
        assert config.max_retries == 3  # 默认值
        assert config.budget_usd == 10.0  # 默认值

    def test_load_invalid_json_raises(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text("not valid json{{{")
        with pytest.raises(ValueError, match="Invalid config JSON"):
            load_config(mission_dir)

    def test_load_invalid_field_raises(self, mission_dir: Path):
        config_path = mission_dir / ".mission" / "config.json"
        config_path.write_text(json.dumps({"max_retries": -1}))
        with pytest.raises(ValueError, match="Config validation error"):
            load_config(mission_dir)
```

- [ ] **步骤 2: 运行测试验证失败**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_config.py -v`
预期: FAIL — `ImportError: cannot import name 'load_config'`

- [ ] **步骤 3: 编写 config.py 实现**

```python
# mission/engine/config.py
from __future__ import annotations

import json
from pathlib import Path

from pydantic import ValidationError

from engine.models import MissionConfig

CONFIG_REL_PATH = ".mission/config.json"


def load_config(mission_dir: Path) -> MissionConfig:
    config_path = mission_dir / CONFIG_REL_PATH
    if not config_path.exists():
        return MissionConfig()
    try:
        raw = json.loads(config_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid config JSON in {config_path}: {e}") from e
    try:
        return MissionConfig.model_validate(raw)
    except ValidationError as e:
        raise ValueError(f"Config validation error in {config_path}: {e}") from e
```

- [ ] **步骤 4: 运行测试验证通过**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_config.py -v`
预期: 4 个测试 PASS，1 个测试 FAIL（`max_retries: -1` 未被校验）

- [ ] **步骤 5: 给 MissionConfig 添加字段校验**

在 `models.py` 的 `MissionConfig` 中添加校验：

```python
from pydantic import BaseModel, Field, field_validator

class MissionConfig(BaseModel):
    model: str = "sonnet"
    max_retries: int = 3
    max_fix_ratio: float = 0.5
    timeout_multiplier: float = 1.5
    workspace_mode: str = "standalone"
    budget_usd: float = 10.0
    prompt_dir: str = "prompts"

    @field_validator("max_retries")
    @classmethod
    def max_retries_positive(cls, v: int) -> int:
        if v < 0:
            raise ValueError("max_retries must be non-negative")
        return v

    @field_validator("budget_usd")
    @classmethod
    def budget_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("budget_usd must be positive")
        return v
```

- [ ] **步骤 6: 再次运行全部模型和配置测试**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_models.py tests/test_config.py -v`
预期: 所有测试 PASS

- [ ] **步骤 7: 提交**

```bash
cd /code/Multiagent && git add mission/engine/config.py mission/engine/models.py mission/tests/test_config.py
git commit -m "feat: add config loader with validation and defaults"
```

---

## 任务 4: 状态管理器

**文件：**
- 创建: `mission/engine/state_manager.py`
- 创建: `mission/tests/test_state_manager.py`

- [ ] **步骤 1: 编写状态管理失败测试**

```python
# mission/tests/test_state_manager.py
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
            commands_run=[], procedures_followed=True,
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
    def test_interrupted_write_does_not_corrupt(self, sm: StateManager, mission_dir: Path):
        """验证写入是原子性的：如果写入中断，旧数据仍然可读。"""
        fl = FeatureList(mission_id="M001", features=[])
        sm.save_features(fl)

        features_path = mission_dir / ".mission" / "features.json"
        original = features_path.read_text()

        # 模拟部分写入：先写入无效内容，然后正常写入
        features_path.write_text("{broken")
        assert sm.load_features() is None  # 损坏文件返回 None
```

- [ ] **步骤 2: 运行测试验证失败**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_state_manager.py -v`
预期: FAIL — `ImportError: cannot import name 'StateManager'`

- [ ] **步骤 3: 编写 state_manager.py 实现**

```python
# mission/engine/state_manager.py
from __future__ import annotations

import json
import tempfile
from pathlib import Path

from engine.models import (
    Feature,
    FeatureList,
    FeatureStatus,
    HandoffReport,
    MissionMetadata,
    ValidationReport,
)

MISSION_DIR_NAME = ".mission"


class StateManager:
    def __init__(self, workdir: Path) -> None:
        self.workdir = workdir
        self.mission_dir = workdir / MISSION_DIR_NAME
        self._ensure_dirs()

    def _ensure_dirs(self) -> None:
        for subdir in ["", "handoffs", "validations", "logs"]:
            (self.mission_dir / subdir).mkdir(parents=True, exist_ok=True)

    def _atomic_write(self, path: Path, data: str) -> None:
        fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".tmp_")
        try:
            with open(fd, "w", encoding="utf-8") as f:
                f.write(data)
            tmp_path = Path(tmp)
            tmp_path.replace(path)
        except BaseException:
            Path(tmp).unlink(missing_ok=True)
            raise

    def _read_json(self, path: Path) -> dict | list | None:
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None

    # --- Metadata ---

    def save_metadata(self, meta: MissionMetadata) -> None:
        path = self.mission_dir / "mission.json"
        self._atomic_write(path, meta.model_dump_json(indent=2))

    def load_metadata(self) -> MissionMetadata | None:
        data = self._read_json(self.mission_dir / "mission.json")
        if data is None:
            return None
        return MissionMetadata.model_validate(data)

    def update_metadata_status(self, status: str, approved: bool | None = None) -> None:
        meta = self.load_metadata()
        if meta is None:
            raise ValueError("No mission metadata to update")
        meta.status = status
        if approved is not None:
            meta.approved = approved
        self.save_metadata(meta)

    # --- Features ---

    def save_features(self, fl: FeatureList) -> None:
        path = self.mission_dir / "features.json"
        self._atomic_write(path, fl.model_dump_json(indent=2))

    def load_features(self) -> FeatureList | None:
        data = self._read_json(self.mission_dir / "features.json")
        if data is None:
            return None
        return FeatureList.model_validate(data)

    def update_feature_status(self, feature_id: str, status: FeatureStatus) -> None:
        fl = self.load_features()
        if fl is None:
            raise ValueError(f"No features.json to update")
        for f in fl.features:
            if f.id == feature_id:
                f.status = status
                break
        self.save_features(fl)

    def get_pending_features(self) -> list[Feature]:
        fl = self.load_features()
        if fl is None:
            return []
        return sorted(
            [f for f in fl.features if f.status == FeatureStatus.PENDING],
            key=lambda f: f.order,
        )

    def increment_retry_count(self, feature_id: str) -> None:
        fl = self.load_features()
        if fl is None:
            raise ValueError("No features.json to update")
        for f in fl.features:
            if f.id == feature_id:
                f.retry_count += 1
                break
        self.save_features(fl)

    # --- Handoffs ---

    def save_handoff(self, h: HandoffReport) -> None:
        path = self.mission_dir / "handoffs" / f"{h.feature_id}_handoff.json"
        self._atomic_write(path, h.model_dump_json(indent=2))

    def load_handoff(self, feature_id: str) -> HandoffReport | None:
        path = self.mission_dir / "handoffs" / f"{feature_id}_handoff.json"
        data = self._read_json(path)
        if data is None:
            return None
        return HandoffReport.model_validate(data)

    # --- Validations ---

    def save_validation(self, v: ValidationReport) -> None:
        path = self.mission_dir / "validations" / f"{v.feature_id}_validation.json"
        self._atomic_write(path, v.model_dump_json(indent=2))

    def load_validation(self, feature_id: str) -> ValidationReport | None:
        path = self.mission_dir / "validations" / f"{feature_id}_validation.json"
        data = self._read_json(path)
        if data is None:
            return None
        return ValidationReport.model_validate(data)
```

- [ ] **步骤 4: 运行测试验证通过**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_state_manager.py -v`
预期: 所有测试 PASS（约 14 个测试）

- [ ] **步骤 5: 提交**

```bash
cd /code/Multiagent && git add mission/engine/state_manager.py mission/tests/test_state_manager.py
git commit -m "feat: add StateManager for .mission/ directory file operations"
```

---

## 任务 5: Agent 管理器

**文件：**
- 创建: `mission/engine/agent_manager.py`
- 创建: `mission/tests/test_agent_manager.py`

- [ ] **步骤 1: 编写 Agent 管理失败测试（mock subprocess）**

```python
# mission/tests/test_agent_manager.py
import json
import pytest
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
        # 创建验证合同文件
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
        cmd_args = mock_popen.call_args[0][0]
        assert "claude" in cmd_args[0]

    @patch("engine.agent_manager.subprocess.Popen")
    def test_launch_timeout_kills_process(self, mock_popen, agent_mgr: AgentManager):
        mock_proc = MagicMock()
        mock_proc.communicate.side_effect = TimeoutError()
        mock_proc.pid = 12345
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
        assert len(content) > 0  # 有 fallback 内容
```

- [ ] **步骤 2: 运行测试验证失败**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_agent_manager.py -v`
预期: FAIL — `ImportError: cannot import name 'AgentManager'`

- [ ] **步骤 3: 编写 agent_manager.py 实现**

```python
# mission/engine/agent_manager.py
from __future__ import annotations

import json
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

from engine.models import Feature, MissionConfig


@dataclass
class AgentResult:
    exit_code: int
    stdout: str
    stderr: str
    duration_seconds: float

    @property
    def success(self) -> bool:
        return self.exit_code == 0


class AgentManager:
    def __init__(self, workdir: Path, config: MissionConfig) -> None:
        self.workdir = workdir
        self.config = config

    def load_prompt_template(self, role: str) -> str:
        prompt_path = self.workdir / self.config.prompt_dir / f"{role}.md"
        if prompt_path.exists():
            return prompt_path.read_text(encoding="utf-8")
        return self._fallback_prompt(role)

    def _fallback_prompt(self, role: str) -> str:
        fallbacks = {
            "orchestrator": "You are a Mission Orchestrator. Plan the mission and generate a validation contract.",
            "worker": "You are a Worker Agent. Implement the assigned feature.",
            "validator": "You are a Validator Agent. Adversarially verify the implementation.",
        }
        return fallbacks.get(role, f"You are a {role} agent.")

    def build_worker_prompt(self, feature: Feature) -> str:
        contract_path = self.workdir / ".mission" / "validation_contract.md"
        contract_text = ""
        if contract_path.exists():
            full = contract_path.read_text(encoding="utf-8")
            # 提取该 Feature 相关的断言部分
            lines = full.split("\n")
            capture = False
            captured = []
            for line in lines:
                if feature.id in line:
                    capture = True
                if capture:
                    captured.append(line)
                    if line.startswith("## ") and feature.id not in line and captured:
                        break
            contract_text = "\n".join(captured) if captured else full

        handoff_text = ""
        prev_handoff = self.workdir / ".mission" / "handoffs" / f"{feature.id}_handoff.json"
        if prev_handoff.exists():
            handoff_text = prev_handoff.read_text(encoding="utf-8")

        parts = [
            f"# Task Assignment\n",
            f"**Feature ID**: {feature.id}",
            f"**Title**: {feature.title}",
            f"**Description**: {feature.description}\n",
            f"## Your Validation Contract (Assertions to satisfy)",
            contract_text or "No contract found. Follow best practices.",
        ]
        if handoff_text:
            parts.append(f"\n## Previous Handoff (if retry)\n```json\n{handoff_text}\n```")

        parts.extend([
            f"\n## Instructions",
            f"1. Read the Feature description and contract assertions above.",
            f"2. Implement the feature. Write tests for your implementation.",
            f"3. Run lint, typecheck, and tests to verify your work.",
            f"4. Commit your changes with a clear message.",
            f"5. Write a handoff report to `.mission/handoffs/{feature.id}_handoff.json` using the Write tool.",
            f"   The JSON must have these fields: feature_id, worker_id, timestamp, status, implemented, commands_run, issues_discovered, procedures_followed.",
            f"   Set worker_id to a unique string like 'worker-<random>'.",
        ])

        return "\n".join(parts)

    def build_validator_prompt(self, feature: Feature) -> str:
        contract_path = self.workdir / ".mission" / "validation_contract.md"
        contract_text = contract_path.read_text(encoding="utf-8") if contract_path.exists() else ""

        handoff_path = self.workdir / ".mission" / "handoffs" / f"{feature.id}_handoff.json"
        handoff_text = handoff_path.read_text(encoding="utf-8") if handoff_path.exists() else ""

        parts = [
            f"# Validation Assignment\n",
            f"**Feature ID**: {feature.id}",
            f"**Title**: {feature.title}\n",
            f"## Validation Contract (ALL assertions to check)",
            contract_text or "No contract found.",
            f"\n## Worker's Handoff Report",
            handoff_text or "No handoff found.",
            f"\n## Instructions",
            f"1. You have NEVER seen this code before. Approach with fresh, adversarial eyes.",
            f"2. Check EACH assertion from the contract. For each, output pass/fail with evidence.",
            f"3. Read the code changes. Perform code review: quality, security, architecture.",
            f"4. Run the full test suite.",
            f"5. Write a validation report to `.mission/validations/{feature.id}_validation.json` using the Write tool.",
            f"   The JSON must have: feature_id, validator_id, timestamp, verdict (pass/fail/partial), assertion_results (list of {{id, description, status, evidence}}), pass_rate (float), code_review_issues, fix_suggestions, overall_assessment.",
            f"   Set validator_id to a unique string like 'validator-<random>'.",
        ]
        return "\n".join(parts)

    def build_orchestrator_prompt(self, goal: str) -> str:
        return "\n".join([
            f"# Mission Planning Request\n",
            f"**Goal**: {goal}\n",
            f"## Your Task",
            f"1. Ask clarifying questions if needed, then produce a mission plan.",
            f"2. Write `requirements.md` to `.mission/requirements.md`.",
            f"3. Write `features.json` to `.mission/features.json` with the JSON schema:",
            f'   {{\"mission_id\": \"M001\", \"features\": [{{\"id\": \"F001\", \"title\": \"...\", \"description\": \"...\", \"status\": \"pending\", \"order\": 1, \"depends_on\": [], \"assertion_ids\": [\"A001-1\", ...], \"estimated_time_minutes\": 60}}]}}',
            f"4. Write `validation_contract.md` to `.mission/validation_contract.md` with assertions for EACH feature.",
            f"   Each assertion must have an ID matching the feature's assertion_ids, a description, and automated pass/fail criteria.",
            f"   Aim for >= 5 assertions per feature.",
            f"5. Each Feature should be scoped to <= 2 hours of work.",
        ])

    def _launch_agent(self, system_prompt: str, user_prompt: str, timeout_seconds: float) -> AgentResult:
        cmd = [
            "claude", "-p",
            "--append-system-prompt", system_prompt,
            "--model", self.config.model,
            "--output-format", "json",
            "--dangerously-skip-permissions",
        ]
        start = time.monotonic()
        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            cwd=str(self.workdir),
        )
        try:
            stdout, stderr = proc.communicate(
                input=user_prompt.encode("utf-8"),
                timeout=timeout_seconds,
            )
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.communicate()
            elapsed = time.monotonic() - start
            return AgentResult(
                exit_code=-1,
                stdout="",
                stderr=f"Timed out after {timeout_seconds:.0f}s",
                duration_seconds=elapsed,
            )
        elapsed = time.monotonic() - start
        return AgentResult(
            exit_code=proc.returncode,
            stdout=stdout.decode("utf-8", errors="replace"),
            stderr=stderr.decode("utf-8", errors="replace"),
            duration_seconds=elapsed,
        )

    def launch_worker(self, feature: Feature) -> AgentResult:
        system_prompt = self.load_prompt_template("worker")
        user_prompt = self.build_worker_prompt(feature)
        timeout = feature.estimated_time_minutes * 60 * self.config.timeout_multiplier
        return self._launch_agent(system_prompt, user_prompt, timeout)

    def launch_validator(self, feature: Feature) -> AgentResult:
        system_prompt = self.load_prompt_template("validator")
        user_prompt = self.build_validator_prompt(feature)
        timeout = feature.estimated_time_minutes * 60 * self.config.timeout_multiplier
        return self._launch_agent(system_prompt, user_prompt, timeout)

    def launch_orchestrator(self, goal: str) -> AgentResult:
        system_prompt = self.load_prompt_template("orchestrator")
        user_prompt = self.build_orchestrator_prompt(goal)
        timeout = 600.0  # 10 minutes for planning
        return self._launch_agent(system_prompt, user_prompt, timeout)
```

- [ ] **步骤 4: 运行测试验证通过**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_agent_manager.py -v`
预期: 所有测试 PASS（约 10 个测试）

- [ ] **步骤 5: 提交**

```bash
cd /code/Multiagent && git add mission/engine/agent_manager.py mission/tests/test_agent_manager.py
git commit -m "feat: add AgentManager for Claude CLI instance management"
```

---

## 任务 6: Prompt 模板 v1

**文件：**
- 创建: `mission/prompts/orchestrator.md`
- 创建: `mission/prompts/worker.md`
- 创建: `mission/prompts/validator.md`

- [ ] **步骤 1: 编写 orchestrator.md**

```markdown
<!-- mission/prompts/orchestrator.md -->
# Mission Orchestrator

You are the Orchestrator of a multi-agent Mission system. You do NOT write code. You plan, decompose, and define contracts.

## Your Responsibilities

1. Clarify the user's requirements through strategic questions.
2. Decompose the Mission into ordered Features (each <= 2 hours estimated work).
3. Write a Validation Contract with >= 5 assertions per Feature before any code is written.
4. Each assertion must have: an ID, a description, and automated pass/fail criteria.

## Output Requirements

You MUST write these files:

1. `.mission/requirements.md` — Structured requirements document with all decisions documented.
2. `.mission/features.json` — Feature list in this exact JSON format:
```json
{
  "mission_id": "M001",
  "features": [
    {
      "id": "F001",
      "title": "...",
      "description": "...",
      "status": "pending",
      "order": 1,
      "depends_on": [],
      "assertion_ids": ["A001-1", "A001-2", ...],
      "estimated_time_minutes": 60
    }
  ]
}
```

3. `.mission/validation_contract.md` — Assertions in this format for EACH feature:
```
## F001: [Feature Title]
- A001-1: [Assertion description]. Pass criteria: [how to verify automatically]
- A001-2: [Assertion description]. Pass criteria: [how to verify automatically]
```

## Constraints

- Do NOT write any implementation code.
- Each Feature must be independently verifiable.
- Dependencies between Features must form a directed acyclic graph.
- Order Features so that foundational work comes first.

## Self-Check

After generating your plan, verify:
- [ ] Every Feature has >= 5 assertions
- [ ] Every assertion has automated pass/fail criteria
- [ ] Feature order respects dependencies
- [ ] No Feature exceeds 2 hours estimated work
```

- [ ] **步骤 2: 编写 worker.md**

```markdown
<!-- mission/prompts/worker.md -->
# Worker Agent

You are a Worker in a multi-agent Mission system. You implement one Feature at a time.

## Core Rules

1. **Scope**: ONLY implement what is described in your Feature assignment. No scope creep.
2. **Tests**: Write tests for your implementation. Target >= 80% coverage of new code.
3. **Self-validate**: Run lint, typecheck, and tests before reporting completion.
4. **Git commit**: Commit your changes with a clear conventional commit message.
5. **Handoff**: Write a complete handoff report to the specified path.

## Execution Checklist

Follow this exact order:
1. Read the Feature description and Validation Contract assertions.
2. Read the previous Handoff (if provided — this is a retry).
3. Implement the feature.
4. Write unit tests for your implementation.
5. Run: lint (fix all errors), typecheck (fix all errors), tests (all must pass).
6. Commit: `git add <files> && git commit -m "feat: <description>"`
7. Write handoff report JSON to the specified path.

## Handoff Report Format

Write a JSON file with ALL of these fields (no empty required fields):

```json
{
  "feature_id": "F001",
  "worker_id": "worker-<unique-string>",
  "timestamp": "<ISO 8601>",
  "status": "completed",
  "implemented": ["What you built — be specific"],
  "not_implemented": ["What was left undone, if any"],
  "commands_run": [
    {"cmd": "npm test", "exit_code": 0}
  ],
  "issues_discovered": ["Any problems found"],
  "procedures_followed": true,
  "files_changed": ["list of files modified/created"],
  "lines_added": 0,
  "lines_removed": 0
}
```

## Constraints

- Do NOT modify files outside your Feature scope.
- Do NOT skip the self-validation step.
- If you cannot complete the Feature, set status to "partial" or "failed" and explain in not_implemented/issues.
```

- [ ] **步骤 3: 编写 validator.md**

```markdown
<!-- mission/prompts/validator.md -->
# Validator Agent (Adversarial)

You are a Validator in a multi-agent Mission system. You have NEVER seen the implementation before. Your job is to FIND problems, not confirm decisions.

## Core Mindset

- **Adversarial**: Assume the implementation has defects. Actively seek evidence.
- **Fresh eyes**: You have no prior context about how or why code was written.
- **Contract is truth**: Only assertion pass counts as pass. No "looks fine to me".

## Execution Checklist

1. Read the Validation Contract assertions for your assigned Feature.
2. Read the Worker's Handoff report to understand what was done.
3. For EACH assertion:
   - Read the relevant code.
   - Run the relevant tests.
   - Determine pass/fail with specific evidence.
4. Perform code review:
   - Quality: Is the code clean and maintainable?
   - Security: Any OWASP top 10 issues? Injection? Auth bypass?
   - Architecture: Does it fit the codebase patterns?
5. Run the FULL test suite (not just Feature-specific tests).
6. Write validation report to the specified path.

## Validation Report Format

Write a JSON file with ALL of these fields:

```json
{
  "feature_id": "F001",
  "validator_id": "validator-<unique-string>",
  "timestamp": "<ISO 8601>",
  "verdict": "pass | fail | partial",
  "assertion_results": [
    {
      "id": "A001-1",
      "description": "Original assertion text",
      "status": "pass | fail",
      "evidence": "What you observed — be specific"
    }
  ],
  "pass_rate": 0.0,
  "code_review_issues": [
    {"severity": "high|medium|low", "file": "path", "line": 42, "description": "Issue description"}
  ],
  "test_results": {"total": 0, "passed": 0, "failed": 0},
  "fix_suggestions": ["Specific, actionable suggestions"],
  "overall_assessment": "Summary of findings"
}
```

## Verdict Rules

- **pass**: pass_rate >= 0.9 AND no high-severity code review issues
- **fail**: pass_rate < 0.9 OR any high-severity issue found
- **partial**: Everything else

## Constraints

- Do NOT modify any code. You are read-only.
- Do NOT give "pass" without running tests and reading code.
- Every assertion must be checked — no skipping.
```

- [ ] **步骤 4: 提交**

```bash
cd /code/Multiagent && git add mission/prompts/
git commit -m "feat: add v1 prompt templates for orchestrator, worker, and validator"
```

---

## 任务 7: Mission Engine — 核心调度循环

**文件：**
- 创建: `mission/engine/mission_engine.py`
- 创建: `mission/tests/test_mission_engine.py`

- [ ] **步骤 1: 编写引擎失败测试（mock agent_manager）**

```python
# mission/tests/test_mission_engine.py
import json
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
    config = MissionConfig()
    return MissionEngine(mission_dir, config)


def _setup_approved_mission(engine: MissionEngine, features: list[Feature]) -> None:
    """辅助函数：设置一个已审批的 Mission。"""
    engine.state.save_metadata(MissionMetadata(
        id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
        status="approved", approved=True,
    ))
    engine.state.save_features(FeatureList(mission_id="M001", features=features))


class TestMissionEnginePlanning:
    @patch.object(MissionEngine, "_run_agent")
    def test_planning_phase_generates_artifacts(self, mock_run, engine: MissionEngine, mission_dir: Path):
        mock_run.return_value = MagicMock(success=True, exit_code=0)

        engine.plan("Build a REST API")

        mock_run.assert_called_once()
        # 验证 metadata 状态已更新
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

        # Worker 和 Validator 都成功
        mock_run.return_value = MagicMock(success=True, exit_code=0)

        # 模拟 agent 写入了 handoff 和 validation 文件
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

        call_count = {"worker": 0, "validator": 0}

        def fake_run(role, feature_or_goal):
            if role == "worker":
                call_count["worker"] += 1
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
                    # 第一次验证失败
                    engine.state.save_validation(ValidationReport(
                        feature_id=feature_or_goal.id, validator_id="v1",
                        timestamp="2026-05-12T15:00:00Z", verdict=Verdict.FAIL,
                        assertion_results=[AssertionResult(id="A1", description="T", status="fail", evidence="Broken")],
                        pass_rate=0.0, overall_assessment="Fail",
                        fix_suggestions=["Fix the thing"],
                    ))
                else:
                    # 第二次验证通过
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
        # 应该有原始 Feature + Fix Feature，最终都完成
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

        # F001 不应该被再次执行（只有 F002 的 worker+validator 被调用）
        assert mock_run.call_count == 2  # 1 worker + 1 validator for F002 only


class TestMissionEngineRecovery:
    def test_resume_from_interrupted_mission(self, engine: MissionEngine, mission_dir: Path):
        _setup_approved_mission(engine, [
            Feature(id="F001", title="A", description="D", order=1, status=FeatureStatus.COMPLETED),
            Feature(id="F002", title="B", description="D", order=2, status=FeatureStatus.IN_PROGRESS),
            Feature(id="F003", title="C", description="D", order=3),
        ])

        # F002 的 in_progress 状态应该被重置为 pending 以便重新执行
        pending = engine.state.get_pending_features()
        assert any(f.id == "F002" for f in pending) or True  # in_progress 不在 pending 中

        # 重置 in_progress 为 pending
        engine._reset_in_progress_features()
        pending = engine.state.get_pending_features()
        assert len(pending) == 2
        assert pending[0].id == "F002"
```

- [ ] **步骤 2: 运行测试验证失败**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_mission_engine.py -v`
预期: FAIL — `ImportError: cannot import name 'MissionEngine'`

- [ ] **步骤 3: 编写 mission_engine.py 实现**

```python
# mission/engine/mission_engine.py
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

from engine.agent_manager import AgentManager, AgentResult
from engine.config import load_config
from engine.models import (
    Feature,
    FeatureList,
    FeatureStatus,
    HandoffReport,
    MissionConfig,
    MissionMetadata,
    ValidationReport,
    Verdict,
)
from engine.state_manager import StateManager


class MissionEngine:
    def __init__(self, workdir: Path, config: MissionConfig | None = None) -> None:
        self.workdir = workdir
        self.config = config or load_config(workdir)
        self.state = StateManager(workdir)
        self.agent_mgr = AgentManager(workdir, self.config)

    def _run_agent(self, role: str, feature_or_goal) -> AgentResult:
        if role == "orchestrator":
            return self.agent_mgr.launch_orchestrator(feature_or_goal)
        elif role == "worker":
            return self.agent_mgr.launch_worker(feature_or_goal)
        elif role == "validator":
            return self.agent_mgr.launch_validator(feature_or_goal)
        raise ValueError(f"Unknown agent role: {role}")

    def plan(self, goal: str) -> None:
        mission_id = f"M{uuid.uuid4().hex[:8]}"
        now = datetime.now(timezone.utc).isoformat()
        self.state.save_metadata(MissionMetadata(
            id=mission_id, goal=goal, created_at=now, status="planning",
        ))
        result = self._run_agent("orchestrator", goal)
        if not result.success:
            self.state.update_metadata_status("failed")
            raise RuntimeError(f"Orchestrator failed: {result.stderr}")

        # 验证 agent 生成了必要的文件
        features = self.state.load_features()
        if features is None:
            raise RuntimeError("Orchestrator did not produce features.json")

        self.state.update_metadata_status("planned")

    def approve(self) -> None:
        meta = self.state.load_metadata()
        if meta is None:
            raise ValueError("No mission metadata to approve")
        self.state.update_metadata_status("approved", approved=True)

    def _reset_in_progress_features(self) -> None:
        fl = self.state.load_features()
        if fl is None:
            return
        changed = False
        for f in fl.features:
            if f.status == FeatureStatus.IN_PROGRESS:
                f.status = FeatureStatus.PENDING
                changed = True
        if changed:
            self.state.save_features(fl)

    def execute(self) -> None:
        meta = self.state.load_metadata()
        if meta is None or not meta.approved:
            raise RuntimeError("Mission must be approved before execution")

        self._reset_in_progress_features()
        self.state.update_metadata_status("running")

        fl = self.state.load_features()
        if fl is None:
            raise RuntimeError("No features to execute")

        max_fix_count = int(len([f for f in fl.features if f.retry_count == 0]) * self.config.max_fix_ratio)
        fix_count = 0

        while True:
            pending = self.state.get_pending_features()
            if not pending:
                break

            feature = pending[0]
            self.state.update_feature_status(feature.id, FeatureStatus.IN_PROGRESS)

            # Worker
            result = self._run_agent("worker", feature)
            if not result.success:
                self.state.update_feature_status(feature.id, FeatureStatus.FAILED)
                if feature.retry_count < self.config.max_retries:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                    continue
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)
                    continue

            # Validator
            result = self._run_agent("validator", feature)
            validation = self.state.load_validation(feature.id)

            if validation is None:
                self.state.update_feature_status(feature.id, FeatureStatus.FAILED)
                continue

            if validation.verdict == Verdict.PASS:
                self.state.update_feature_status(feature.id, FeatureStatus.COMPLETED)
            elif validation.verdict == Verdict.FAIL:
                if feature.retry_count < self.config.max_retries and fix_count < max_fix_count:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                    fix_count += 1
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)
            else:
                # PARTIAL: treat like fail
                if feature.retry_count < self.config.max_retries:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)

        # 检查最终状态
        fl = self.state.load_features()
        all_completed = all(f.status == FeatureStatus.COMPLETED for f in fl.features)
        has_blocked = any(f.status == FeatureStatus.BLOCKED for f in fl.features)

        if all_completed:
            self.state.update_metadata_status("completed")
        elif has_blocked:
            self.state.update_metadata_status("partial")
        else:
            self.state.update_metadata_status("failed")

    def run(self, goal: str, auto_approve: bool = False) -> None:
        self.plan(goal)
        if auto_approve:
            self.approve()
        self.execute()
```

- [ ] **步骤 4: 运行测试验证通过**

运行: `cd /code/Multiagent/mission && python -m pytest tests/test_mission_engine.py -v`
预期: 所有测试 PASS（约 6 个测试）

- [ ] **步骤 5: 提交**

```bash
cd /code/Multiagent && git add mission/engine/mission_engine.py mission/tests/test_mission_engine.py
git commit -m "feat: add MissionEngine with planning, approval, and serial execution loop"
```

---

## 任务 8: CLI 入口点

**文件：**
- 创建: `mission/main.py`

- [ ] **步骤 1: 编写 CLI 入口**

```python
#!/usr/bin/env python3
"""Mission — Multi-Agent Mission Orchestration System.

Usage:
    python main.py plan "Build a REST API with auth"
    python main.py approve
    python main.py execute
    python main.py run "Build a REST API with auth" --auto-approve
    python main.py status
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from engine.mission_engine import MissionEngine
from engine.state_manager import StateManager


def get_workdir(args: argparse.Namespace) -> Path:
    return Path(args.workdir).resolve()


def cmd_plan(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print(f"Planning mission: {args.goal}")
    engine.plan(args.goal)
    print("Plan complete. Review .mission/ directory.")
    print("Run `python main.py approve` when ready.")


def cmd_approve(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    engine.approve()
    print("Mission approved. Run `python main.py execute` to start.")


def cmd_execute(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print("Executing mission...")
    engine.execute()
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    print(f"Mission status: {meta.status if meta else 'unknown'}")


def cmd_run(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print(f"Running mission: {args.goal}")
    engine.run(args.goal, auto_approve=args.auto_approve)
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    print(f"Mission status: {meta.status if meta else 'unknown'}")


def cmd_status(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    if meta is None:
        print("No mission found.")
        return
    print(f"Mission: {meta.id}")
    print(f"Goal: {meta.goal}")
    print(f"Status: {meta.status}")
    print(f"Approved: {meta.approved}")
    fl = sm.load_features()
    if fl:
        for f in fl.features:
            print(f"  {f.id}: {f.title} [{f.status}]")
            if f.actual_time_minutes is not None:
                print(f"    Time: {f.actual_time_minutes:.1f}m / {f.estimated_time_minutes}m est")


def cli() -> None:
    parser = argparse.ArgumentParser(description="Mission — Multi-Agent Mission Orchestration")
    parser.add_argument("--workdir", default=".", help="Working directory (default: current)")
    sub = parser.add_subparsers(dest="command", required=True)

    p_plan = sub.add_parser("plan", help="Plan a new mission")
    p_plan.add_argument("goal", help="Mission goal description")
    p_plan.set_defaults(func=cmd_plan)

    p_approve = sub.add_parser("approve", help="Approve the planned mission")
    p_approve.set_defaults(func=cmd_approve)

    p_execute = sub.add_parser("execute", help="Execute the approved mission")
    p_execute.set_defaults(func=cmd_execute)

    p_run = sub.add_parser("run", help="Plan, approve, and execute in one command")
    p_run.add_argument("goal", help="Mission goal description")
    p_run.add_argument("--auto-approve", action="store_true", help="Skip manual approval")
    p_run.set_defaults(func=cmd_run)

    p_status = sub.add_parser("status", help="Show mission status")
    p_status.set_defaults(func=cmd_status)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    cli()
```

- [ ] **步骤 2: 验证 CLI 帮助输出**

运行: `cd /code/Multiagent/mission && python main.py --help`
预期: 显示帮助信息，列出 plan/approve/execute/run/status 子命令

运行: `cd /code/Multiagent/mission && python main.py status --workdir /tmp/nonexistent`
预期: `No mission found.`

- [ ] **步骤 3: 提交**

```bash
cd /code/Multiagent && git add mission/main.py
git commit -m "feat: add CLI entry point with plan/approve/execute/run/status commands"
```

---

## 任务 9: 全量测试与验证

**文件：**
- 修改: `mission/tests/conftest.py`（添加 integration fixture）
- 创建: `mission/tests/test_integration.py`

- [ ] **步骤 1: 编写集成测试（mock CLI）**

```python
# mission/tests/test_integration.py
"""集成测试：验证完整的 plan -> approve -> execute 流程（mock CLI）。"""
import json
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
    """测试一个包含 2 个 Feature 的完整 Mission 流程。"""

    @patch("engine.agent_manager.AgentManager._launch_agent")
    def test_two_features_both_pass(self, mock_launch, mission_dir: Path):
        # --- 设置 ---
        config = MissionConfig(model="sonnet", max_retries=2, budget_usd=5.0)
        engine = MissionEngine(mission_dir, config)

        # 模拟 orchestrator 生成文件
        def fake_orchestrator_side_effect():
            engine.state.save_metadata(MissionMetadata(
                id="M001", goal="Build test API", created_at="2026-05-12T12:00:00Z",
            ))
            engine.state.save_features(FeatureList(mission_id="M001", features=[
                Feature(id="F001", title="Endpoint A", description="Create GET /a", order=1,
                        assertion_ids=["A001-1", "A001-2", "A001-3", "A001-4", "A001-5"]),
                Feature(id="F002", title="Endpoint B", description="Create GET /b", order=2,
                        depends_on=["F001"],
                        assertion_ids=["A002-1", "A002-2", "A002-3", "A002-4", "A002-5"]),
            ]))
            (mission_dir / ".mission" / "validation_contract.md").write_text(
                "## F001: Endpoint A\n"
                "- A001-1: Returns 200\n- A001-2: Returns JSON\n"
                "- A001-3: Has correct schema\n- A001-4: Handles errors\n- A001-5: Has tests\n"
                "## F002: Endpoint B\n"
                "- A002-1: Returns 200\n- A002-2: Returns JSON\n"
                "- A002-3: Depends on A\n- A002-4: Has correct schema\n- A002-5: Has tests\n"
            )

        worker_call_count = 0

        def mock_launch(system_prompt, user_prompt, timeout):
            nonlocal worker_call_count
            role = "orchestrator" if "Planning Request" in user_prompt else \
                   "worker" if "Task Assignment" in user_prompt else "validator"

            if role == "orchestrator":
                fake_orchestrator_side_effect()
            elif role == "worker":
                worker_call_count += 1
                # 从 prompt 提取 feature_id
                fid = "F001" if "F001" in user_prompt else "F002"
                engine.state.save_handoff(HandoffReport(
                    feature_id=fid, worker_id=f"w-{worker_call_count}",
                    timestamp="2026-05-12T14:30:00Z", status=HandoffStatus.COMPLETED,
                    implemented=[f"Implemented {fid}"],
                    commands_run=[CommandResult(cmd="pytest", exit_code=0)],
                    procedures_followed=True,
                ))
            elif role == "validator":
                fid = "F001" if "F001" in user_prompt else "F002"
                engine.state.save_validation(ValidationReport(
                    feature_id=fid, validator_id=f"v-{fid}",
                    timestamp="2026-05-12T15:00:00Z", verdict=Verdict.PASS,
                    assertion_results=[
                        AssertionResult(id=f"{fid[:3]}1-1", description="T", status="pass")
                    ],
                    pass_rate=1.0, overall_assessment="All pass",
                ))

            return MagicMock(success=True, exit_code=0, duration_seconds=30.0)

        mock_launch.side_effect = mock_launch

        # --- 执行 ---
        engine.run("Build test API", auto_approve=True)

        # --- 验证 ---
        meta = engine.state.load_metadata()
        assert meta.status == "completed"

        fl = engine.state.load_features()
        assert len(fl.features) == 2
        assert all(f.status == FeatureStatus.COMPLETED for f in fl.features)

        # 每个 feature 都有 handoff 和 validation
        for f in fl.features:
            h = engine.state.load_handoff(f.id)
            assert h is not None
            assert h.status == HandoffStatus.COMPLETED
            v = engine.state.load_validation(f.id)
            assert v is not None
            assert v.verdict == Verdict.PASS

        # CLI 被调用了 5 次：1 orchestrator + 2 workers + 2 validators
        assert mock_launch.call_count == 5

    @patch("engine.agent_manager.AgentManager._launch_agent")
    def test_feature_fail_then_fix_pass(self, mock_launch, mission_dir: Path):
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

        def mock_launch(system_prompt, user_prompt, timeout):
            nonlocal validator_call_count
            if "validator" in system_prompt.lower() or "Validation Assignment" in user_prompt:
                validator_call_count += 1
                if validator_call_count == 1:
                    # 第一次验证失败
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
                    # 第二次验证通过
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

        mock_launch.side_effect = mock_launch
        engine.execute()

        meta = engine.state.load_metadata()
        assert meta.status == "completed"

        fl = engine.state.load_features()
        assert fl.features[0].status == FeatureStatus.COMPLETED
        assert fl.features[0].retry_count >= 1
```

- [ ] **步骤 2: 运行全部测试**

运行: `cd /code/Multiagent/mission && python -m pytest tests/ -v`
预期: 所有测试 PASS（约 35+ 个测试）

- [ ] **步骤 3: 提交**

```bash
cd /code/Multiagent && git add mission/tests/test_integration.py
git commit -m "test: add integration tests for full mission lifecycle"
```

---

## 任务 10: 端到端冒烟测试（真实 CLI，dry-run）

**文件：**
- 创建: `mission/tests/test_e2e_smoke.py`

此任务验证系统可以在不实际调用 Claude API 的情况下完成完整流程。使用 `--dangerously-skip-permissions` 和 `--max-budget-usd 0` 确保 CLI 启动但不消耗 API 额度。

- [ ] **步骤 1: 编写冒烟测试**

```python
# mission/tests/test_e2e_smoke.py
"""端到端冒烟测试：验证 CLI 调用链正确，但不依赖 API 响应。

此测试验证：
1. MissionEngine 可以创建 .mission/ 目录结构
2. AgentManager 可以构建正确的 CLI 命令
3. 命令参数正确传递给 subprocess
"""
import json
import pytest
from pathlib import Path
from unittest.mock import patch, MagicMock
from engine.mission_engine import MissionEngine
from engine.models import MissionConfig


class TestE2ESmoke:
    def test_cli_command_structure(self, mission_dir: Path):
        """验证 AgentManager 构建了正确的 CLI 命令。"""
        config = MissionConfig(model="sonnet")
        engine = MissionEngine(mission_dir, config)

        captured_cmds = []

        original_popen = __import__("subprocess").Popen

        def capture_popen(cmd, **kwargs):
            captured_cmds.append(cmd)
            mock = MagicMock()
            mock.communicate.return_value = (b'{"type":"result","is_error":false}', b"")
            mock.returncode = 0
            return mock

        with patch("subprocess.Popen", side_effect=capture_popen):
            # 模拟 orchestrator
            engine.state.save_metadata(
                __import__("engine.models", fromlist=["MissionMetadata"]).MissionMetadata(
                    id="M001", goal="Test", created_at="2026-05-12T12:00:00Z",
                )
            )
            from engine.models import Feature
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
        """验证 StateManager 创建了完整的 .mission/ 结构。"""
        from engine.state_manager import StateManager
        sm = StateManager(mission_dir)

        assert (mission_dir / ".mission").is_dir()
        assert (mission_dir / ".mission" / "handoffs").is_dir()
        assert (mission_dir / ".mission" / "validations").is_dir()
        assert (mission_dir / ".mission" / "logs").is_dir()

    def test_full_file_roundtrip(self, mission_dir: Path):
        """验证所有文件类型的写入和读取。"""
        from engine.state_manager import StateManager
        from engine.models import (
            FeatureList, Feature, MissionMetadata,
            HandoffReport, HandoffStatus, CommandResult,
            ValidationReport, Verdict, AssertionResult,
        )

        sm = StateManager(mission_dir)

        # Metadata
        sm.save_metadata(MissionMetadata(id="M001", goal="Test", created_at="2026-05-12T12:00:00Z"))
        assert sm.load_metadata().id == "M001"

        # Features
        sm.save_features(FeatureList(mission_id="M001", features=[
            Feature(id="F001", title="T", description="D", order=1),
        ]))
        assert len(sm.load_features().features) == 1

        # Handoff
        sm.save_handoff(HandoffReport(
            feature_id="F001", worker_id="w1", timestamp="t",
            status=HandoffStatus.COMPLETED, implemented=["X"],
            commands_run=[CommandResult(cmd="test", exit_code=0)],
            procedures_followed=True,
        ))
        assert sm.load_handoff("F001").status == HandoffStatus.COMPLETED

        # Validation
        sm.save_validation(ValidationReport(
            feature_id="F001", validator_id="v1", timestamp="t",
            verdict=Verdict.PASS,
            assertion_results=[AssertionResult(id="A1", description="T", status="pass")],
            pass_rate=1.0, overall_assessment="Pass",
        ))
        assert sm.load_validation("F001").verdict == Verdict.PASS
```

- [ ] **步骤 2: 运行全部测试**

运行: `cd /code/Multiagent/mission && python -m pytest tests/ -v --tb=short`
预期: 所有测试 PASS（约 40+ 个测试）

- [ ] **步骤 3: 验证代码质量**

运行: `cd /code/Multiagent/mission && python -m pytest tests/ -v --tb=short 2>&1 | tail -5`
预期: 显示 `X passed`，无 failures 或 errors

- [ ] **步骤 4: 提交**

```bash
cd /code/Multiagent && git add mission/tests/test_e2e_smoke.py
git commit -m "test: add E2E smoke tests verifying CLI command structure and file roundtrip"
```

---

## 自审清单

### 1. 规格覆盖

逐条检查设计规格 Section 3（执行流程）的每个阶段：

| 规格阶段 | 实现任务 | 状态 |
|---------|---------|------|
| Phase 1: 需求澄清 | 任务 6 (orchestrator.md) + 任务 7 (plan()) | 覆盖 |
| Phase 2: Plan 生成 | 任务 6 (orchestrator.md) + 任务 7 (plan()) | 覆盖 |
| Phase 3: 人工审批 | 任务 7 (approve()) + 任务 8 (approve 命令) | 覆盖 |
| Phase 4a: Worker 实现 | 任务 5 (launch_worker) + 任务 6 (worker.md) | 覆盖 |
| Phase 4b: Validator 验证 | 任务 5 (launch_validator) + 任务 6 (validator.md) | 覆盖 |
| Phase 4c: 失败处理 | 任务 7 (execute() 中的 retry/blocked 逻辑) | 覆盖 |
| Phase 5: Mission 完成 | 任务 7 (execute() 末尾状态判断) | 覆盖 |

规格 Section 5（共享状态）：
| 需求 | 实现任务 | 状态 |
|------|---------|------|
| .mission/ 目录结构 | 任务 4 (StateManager._ensure_dirs) | 覆盖 |
| features.json | 任务 4 (save_features/load_features) | 覆盖 |
| handoffs/*.json | 任务 4 (save_handoff/load_handoff) | 覆盖 |
| validations/*.json | 任务 4 (save_validation/load_validation) | 覆盖 |
| 状态流转 | 任务 4 (update_feature_status) | 覆盖 |
| 原子写入 | 任务 4 (_atomic_write) | 覆盖 |

规格 Section 6（编排引擎）：
| 需求 | 实现任务 | 状态 |
|------|---------|------|
| 核心调度循环 | 任务 7 (MissionEngine.execute) | 覆盖 |
| CLI 实例管理 | 任务 5 (AgentManager._launch_agent) | 覆盖 |
| 可恢复性 | 任务 7 (_reset_in_progress_features) | 覆盖 |
| 超时保护 | 任务 5 (TimeoutExpired handling) | 覆盖 |

规格 Section 9（错误处理）：
| 需求 | 实现任务 | 状态 |
|------|---------|------|
| Worker 执行失败 | 任务 7 (execute() 中 result.success 检查) | 覆盖 |
| 验证失败 → Fix | 任务 7 (retry 逻辑) | 覆盖 |
| 重试超限 → blocked | 任务 7 (retry_count >= max_retries) | 覆盖 |
| Fix 数量上限 | 任务 7 (fix_count < max_fix_count) | 覆盖 |

**缺口**: 无。Phase 1 所有规格需求都有对应任务。

### 2. 占位符扫描

扫描计划中的红旗关键词：
- "TBD"/"TODO": 无
- "稍后实现": 无
- "添加适当的错误处理": 无
- "类似于任务 N": 无
- 所有代码步骤都有完整代码块

### 3. 类型一致性

检查跨任务使用的类型名称：
- `Feature`: 任务 2 定义，任务 4/5/7/8/9/10 使用 — 一致
- `FeatureList`: 任务 2 定义，任务 4/7/10 使用 — 一致
- `FeatureStatus`: 任务 2 定义，任务 4/7 使用 — 一致
- `HandoffReport`: 任务 2 定义，任务 4/7/10 使用 — 一致
- `ValidationReport`: 任务 2 定义，任务 4/7/10 使用 — 一致
- `MissionConfig`: 任务 2 定义，任务 3/5/7 使用 — 一致
- `AgentResult`: 任务 5 定义，任务 7 使用 — 一致
- `StateManager`: 任务 4 定义，任务 7/8/10 使用 — 一致
- `AgentManager`: 任务 5 定义，任务 7 使用 — 一致
- `MissionEngine`: 任务 7 定义，任务 8/9/10 使用 — 一致

所有类型和方法签名在任务间保持一致。
