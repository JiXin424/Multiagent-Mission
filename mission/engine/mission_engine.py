from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

from engine.agent_manager import AgentManager, AgentResult
from engine.budget_tracker import BudgetTracker
from engine.config import load_config
from engine.models import (
    Feature,
    FeatureList,
    FeatureStatus,
    MissionConfig,
    MissionMetadata,
    Verdict,
)
from engine.state_manager import StateManager


class MissionEngine:
    def __init__(self, workdir: Path, config: MissionConfig | None = None) -> None:
        self.workdir = workdir
        self.config = config or load_config(workdir)
        self.state = StateManager(workdir)
        self.agent_mgr = AgentManager(workdir, self.config)
        self.budget = BudgetTracker(workdir)

    def _run_agent(self, role: str, feature_or_goal) -> AgentResult:
        feature_id = feature_or_goal.id if isinstance(feature_or_goal, Feature) else None
        if role == "orchestrator":
            result = self.agent_mgr.launch_orchestrator(feature_or_goal)
        elif role == "worker":
            result = self.agent_mgr.launch_worker(feature_or_goal)
        elif role == "validator":
            result = self.agent_mgr.launch_validator(feature_or_goal)
        else:
            raise ValueError(f"Unknown agent role: {role}")

        self.budget.log_agent_result(
            role=role,
            feature_id=feature_id,
            duration_seconds=result.duration_seconds,
            exit_code=result.exit_code,
            success=result.success,
            detail=str(result.stderr)[:200] if result.stderr else None,
        )
        return result

    def plan(self, goal: str) -> None:
        mission_id = f"M{uuid.uuid4().hex[:8]}"
        now = datetime.now(timezone.utc).isoformat()
        self.state.save_metadata(MissionMetadata(
            id=mission_id, goal=goal, created_at=now, status="planning",
        ))
        self.budget.log_event("planning_started", f"Goal: {goal}")

        result = self._run_agent("orchestrator", goal)
        if not result.success:
            self.state.update_metadata_status("failed")
            self.budget.log_event("planning_failed", result.stderr[:200])
            raise RuntimeError(f"Orchestrator failed: {result.stderr}")

        features = self.state.load_features()
        if features is None:
            self.state.update_metadata_status("failed")
            raise RuntimeError("Orchestrator did not produce features.json")

        self.state.update_metadata_status("planned")
        self.budget.log_event("planning_completed", f"{len(features.features)} features planned")

    def approve(self) -> None:
        meta = self.state.load_metadata()
        if meta is None:
            raise ValueError("No mission metadata to approve")
        self.state.update_metadata_status("approved", approved=True)
        self.budget.log_event("mission_approved")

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
        self.budget.log_event("execution_started")

        fl = self.state.load_features()
        if fl is None:
            raise RuntimeError("No features to execute")

        original_count = len([f for f in fl.features if f.retry_count == 0])
        max_fix_count = int(original_count * self.config.max_fix_ratio)
        fix_count = 0

        while True:
            pending = self.state.get_pending_features()
            if not pending:
                break

            feature = pending[0]
            self.state.update_feature_status(feature.id, FeatureStatus.IN_PROGRESS)
            self.budget.log_event("feature_started", f"{feature.id}: {feature.title}")

            # Worker
            result = self._run_agent("worker", feature)
            if not result.success:
                self.state.update_feature_status(feature.id, FeatureStatus.FAILED)
                if feature.retry_count < self.config.max_retries:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                    self.budget.log_event("feature_worker_failed_retry", feature.id)
                    continue
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)
                    self.budget.log_event("feature_blocked_worker", feature.id)
                    continue

            # Validator
            result = self._run_agent("validator", feature)
            validation = self.state.load_validation(feature.id)

            if validation is None:
                self.state.update_feature_status(feature.id, FeatureStatus.FAILED)
                self.budget.log_event("feature_validation_missing", feature.id)
                continue

            if validation.verdict == Verdict.PASS:
                self.state.update_feature_status(feature.id, FeatureStatus.COMPLETED)
                self.budget.log_event("feature_completed", feature.id)
            elif validation.verdict == Verdict.FAIL:
                if feature.retry_count < self.config.max_retries and fix_count < max_fix_count:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                    fix_count += 1
                    self.budget.log_event(
                        "feature_validation_failed_retry",
                        f"{feature.id} pass_rate={validation.pass_rate:.0%}",
                    )
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)
                    self.budget.log_event("feature_blocked_validation", feature.id)
            else:
                # PARTIAL: treat like fail
                if feature.retry_count < self.config.max_retries:
                    self.state.increment_retry_count(feature.id)
                    self.state.update_feature_status(feature.id, FeatureStatus.PENDING)
                    self.budget.log_event("feature_partial_retry", feature.id)
                else:
                    self.state.update_feature_status(feature.id, FeatureStatus.BLOCKED)
                    self.budget.log_event("feature_blocked_partial", feature.id)

        # Check final state
        fl = self.state.load_features()
        all_completed = all(f.status == FeatureStatus.COMPLETED for f in fl.features)
        has_blocked = any(f.status == FeatureStatus.BLOCKED for f in fl.features)

        if all_completed:
            self.state.update_metadata_status("completed")
            self.budget.log_event("mission_completed")
        elif has_blocked:
            self.state.update_metadata_status("partial")
            self.budget.log_event("mission_partial")
        else:
            self.state.update_metadata_status("failed")
            self.budget.log_event("mission_failed")

    def run(self, goal: str, auto_approve: bool = False) -> None:
        self.plan(goal)
        if auto_approve:
            self.approve()
        self.execute()
