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

        original_count = len([f for f in fl.features if f.retry_count == 0])
        max_fix_count = int(original_count * self.config.max_fix_ratio)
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

        # Check final state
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
