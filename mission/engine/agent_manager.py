from __future__ import annotations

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

        validation_text = ""
        prev_validation = self.workdir / ".mission" / "validations" / f"{feature.id}_validation.json"
        if prev_validation.exists():
            validation_text = prev_validation.read_text(encoding="utf-8")

        parts = [
            f"# Task Assignment\n",
            f"**Feature ID**: {feature.id}",
            f"**Title**: {feature.title}",
            f"**Description**: {feature.description}\n",
            f"## Your Validation Contract (Assertions to satisfy)",
            contract_text or "No contract found. Follow best practices.",
        ]
        if handoff_text:
            parts.append(f"\n## Previous Handoff (this is a retry)\n```json\n{handoff_text}\n```")

        if validation_text:
            parts.append(
                f"\n## Previous Validation Report (fix these issues)\n"
                f"This validation FAILED. You must address the specific failures below.\n"
                f"```json\n{validation_text}\n```"
            )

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
            f"4. Run the FULL test suite.",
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
            f'   {{"mission_id": "M001", "features": [{{"id": "F001", "title": "...", "description": "...", "status": "pending", "order": 1, "depends_on": [], "assertion_ids": ["A001-1", ...], "estimated_time_minutes": 60}}]}}',
            f"4. Write `validation_contract.md` to `.mission/validation_contract.md` with assertions for EACH feature.",
            f"   Each assertion must have an ID matching the feature's assertion_ids, a description, and automated pass/fail criteria.",
            f"   Aim for >= 5 assertions per feature.",
            f"5. Each Feature should be scoped to <= 2 hours of work.",
        ])

    def _launch_agent(self, system_prompt: str, user_prompt: str, timeout_seconds: float, role: str = "worker") -> AgentResult:
        settings_path = self.config.settings_path or str(self.workdir / ".claude" / "settings.local.json")
        if not Path(settings_path).exists():
            settings_path = "/code/Multiagent/.claude/settings.local.json"

        cmd = [
            "claude", "-p",
            "--append-system-prompt", system_prompt,
            "--model", self.config.get_model_for_role(role),
            "--output-format", "json",
            "--allowedTools", self.config.allowed_tools,
            "--settings", settings_path,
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
        return self._launch_agent(system_prompt, user_prompt, timeout, role="worker")

    def launch_validator(self, feature: Feature) -> AgentResult:
        system_prompt = self.load_prompt_template("validator")
        user_prompt = self.build_validator_prompt(feature)
        timeout = feature.estimated_time_minutes * 60 * self.config.timeout_multiplier
        return self._launch_agent(system_prompt, user_prompt, timeout, role="validator")

    def launch_orchestrator(self, goal: str) -> AgentResult:
        system_prompt = self.load_prompt_template("orchestrator")
        user_prompt = self.build_orchestrator_prompt(goal)
        timeout = 600.0
        return self._launch_agent(system_prompt, user_prompt, timeout, role="orchestrator")
