from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, Field, field_validator


class BudgetEntry(BaseModel):
    role: str
    feature_id: str | None = None
    duration_seconds: float
    exit_code: int
    success: bool


class LogEntry(BaseModel):
    timestamp: str
    event: str
    role: str
    feature_id: str | None = None
    duration_seconds: float | None = None
    success: bool | None = None
    detail: str | None = None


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
    model: str = "glm-5-turbo"
    max_retries: int = 3
    max_fix_ratio: float = 0.5
    timeout_multiplier: float = 1.5
    workspace_mode: str = "standalone"  # "standalone" | "direct"
    budget_usd: float = 10.0
    prompt_dir: str = "prompts"
    role_models: dict[str, str] = Field(default_factory=dict)
    allowed_tools: str = "Bash,Edit,Read,Write"
    settings_path: str = ""

    def get_model_for_role(self, role: str) -> str:
        return self.role_models.get(role, self.model)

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


class MissionMetadata(BaseModel):
    id: str
    goal: str
    status: str = "created"  # created | planning | approved | running | completed | failed
    created_at: str
    approved: bool = False
