# Multi-Agent Mission System — Design Specification

> **Date**: 2026-05-12
> **Status**: Approved
> **Inspiration**: Factory Missions (Luke Alvoeiro, "真正能够落地交付的多智能体架构")
> **Scope**: Phase 1 — Core Loop

---

## 1. Vision & Goals

Build an open-source multi-agent orchestration system where:

- **Human decides WHAT to build; the system figures out HOW.**
- Agents coordinate through structured handoffs and shared state.
- Architecture guarantees discipline; models provide intelligence.
- The system improves automatically as better models become available.

### Target Users

1. Individual developers and small teams for daily development automation.
2. Open-source community as a reproducible multi-agent framework.
3. Research context for potential academic publication.

### Success Criteria (Quantified)

| Dimension | Metric | Baseline | Excellent |
|-----------|--------|----------|-----------|
| Correctness | Validation contract first-pass rate | >= 60% | >= 80% |
| Correctness | Final pass rate | 100% | 100% |
| Efficiency | Mission time vs human estimate | <= 2x human | <= 1x human |
| Efficiency | Token consumption per effective LOC | <= 5000 tok/line | <= 2000 tok/line |
| Efficiency | Rework rate (total features / original features - 1) | <= 50% | <= 20% |
| Quality | Final test coverage | >= 70% | >= 90% |
| Quality | Code review defect density | >= 1 issue/100 LOC | >= 3 issues/100 LOC |
| Reliability | Mission interruption rate (requiring human) | <= 30% | <= 10% |
| Reliability | Handoff completeness rate | >= 90% | 100% |

---

## 2. Architecture Overview

### 2.1 Approach: CLI-Orchestrator Pattern

Each agent role is a Claude Code CLI instance managed by a Python orchestration engine:

```
┌─────────────────────────────────────────────────────────────┐
│                    MISSION CONTROL (Web)                     │
│            Bird's eye view: progress, budget, agent status   │
└─────────────────────────────────────────────────────────────┘
                              │
                     ┌────────┴────────┐
                     │  ORCHESTRATOR   │
                     │  (CLI instance) │
                     │  Plan + Contract │
                     └────────┬────────┘
                              │
               ┌──────────────┼──────────────┐
               │              │              │
      ┌────────┴────────┐    │    ┌────────┴────────┐
      │  CHILD WORKERS  │    │    │CHILD VALIDATORS  │
      │  (CLI instances)│    │    │ (CLI instances)  │
      │  Serial exec    │    │    │ Adversarial      │
      │  Clean context  │    │    │ Never seen code  │
      │  Implement+Git  │    │    │ Scrutiny first   │
      └─────────────────┘    │    └─────────────────┘
                              │
                     ┌────────┴────────┐
                     │  SHARED STATE   │
                     │  features.json  │
                     │  handoffs/*.json│
                     │  validations/   │
                     │  contract.md    │
                     └─────────────────┘
```

### 2.2 Core Concepts

| Concept | Definition |
|---------|-----------|
| **Mission** | A complete software goal from description to verified completion. Contains multiple Features. |
| **Feature** | An atomic task unit within a Mission. Completed by one Worker, verified by one Validator. |
| **Validation Contract** | Assertion set written by Orchestrator before any code. Defines "done" for each Feature. |
| **Handoff** | Structured report a Worker fills upon completion. The only way context passes between agents. |
| **Agent Role** | Three roles: Orchestrator (plan + contract), Worker (implement), Validator (adversarial verify). |

### 2.3 Key Design Decisions

1. **Serial execution**: Features execute one at a time. Each Worker inherits the full codebase from the previous Worker via Git.
2. **Clean context**: Every Worker/Validator starts as a fresh CLI instance with no conversation history.
3. **Validation before implementation**: Validation Contract is written before code.
4. **File system as shared state**: `.mission/` directory holds all inter-agent communication.
5. **Prompt-driven orchestration**: Orchestration logic lives in prompt templates, not in hardcoded state machines.
6. **Thick prompt layer, thin deterministic layer**: Prompts hold intelligence; Python code handles bookkeeping only.
7. **Single model initially, model-agnostic architecture**: Start with one LLM provider, design interfaces for future multi-model support.
8. **Configurable workspace mode**: Support both standalone workspace and direct-on-target-repo modes.

---

## 3. Execution Flow with Quantified Gates

```
Phase 1: Requirements Clarification
    Gate: Ambiguity resolution rate >= 95% (all critical decision points confirmed)
    Output: requirements.md

Phase 2: Mission Plan Generation
    Gate:
      - Feature granularity: each Feature estimated <= 2h work
      - Contract coverage: assertions >= Feature count x 5
      - Plan completeness: 100% Features have corresponding contract sections
    Output: features.json + validation_contract.md

Phase 3: Human Approval
    Gate: Explicit user approval (blocking gate)
    Output: approved flag in mission.json

Phase 4: Feature Serial Execution Loop
    ├── 4a. Worker Implementation
    │   Gate:
    │     - Compile/lint/typecheck: 100% pass
    │     - Existing tests: regression rate = 0
    │     - New code test coverage >= 80%
    │     - Handoff report: all 5 required fields non-empty
    │     - Execution time <= estimate x 1.5
    │
    ├── 4b. Validator Adversarial Verification
    │   Gate:
    │     - Contract assertion pass rate >= 90% (first pass) / 100% (post-fix)
    │     - Code review issue density >= 1 issue/100 LOC new code
    │     - Validation report: verdict consistent with assertion pass rate
    │     - Fix suggestions: actionable and specific
    │
    ├── 4c. Failure Handling
    │   Gate:
    │     - Fix scope <= original change volume x 150%
    │     - Retry count per Feature <= 3 (exceeds = human escalation)
    │     - Total Fix Features <= original Feature count x 50%
    │
    └── Loop until all Features pass

Phase 5: Mission Completion
    Gate:
      - All Features: contract assertions 100% pass
      - E2E test suite: all pass
      - Codebase health: lint + typecheck + test all green
      - Handoff chain: every Feature has corresponding records
```

---

## 4. Module Specifications

### 4.1 Orchestrator

**Responsibilities:**

1. Multi-turn dialogue with user to clarify requirements, constraints, and boundaries.
2. Decompose Mission into ordered Feature list.
3. Generate Validation Contract with assertions for each Feature.
4. Dispatch Worker and Validator instances serially.
5. Analyze validation failures and decide retry or Fix Feature generation.
6. Track Mission-level progress and health.

**Does NOT:**

- Write code directly.
- Run tests directly.
- Manage the file system directly (operates through Worker/Validator).

**Implementation:** Claude Code CLI instance with special system prompt (`prompts/orchestrator.md`).

**I/O Interface:**

| Stage | Input | Output |
|-------|-------|--------|
| Requirements clarification | User natural language | `requirements.md` |
| Task decomposition | `requirements.md` | `features.json` |
| Contract generation | `features.json` | `validation_contract.md` |
| Dispatch | Feature state + validation result | CLI launch commands + prompts |
| Failure handling | Validation report + handoff | Fix Feature or escalation flag |

**Quantified Gates:**

| Operation | Acceptance Criteria |
|-----------|-------------------|
| Requirements clarification | `requirements.md` produced with critical decision coverage >= 95% |
| Task decomposition | Each Feature granularity <= 2h, dependency graph is acyclic |
| Contract generation | >= 5 assertions per Feature, each assertion has automated pass/fail criteria |
| Dispatch latency | From validation report to next action <= 30s |
| Failure handling | Retry strategy sound (max 3 per Feature), fix scope bounded |

### 4.2 Worker

**Responsibilities:**

1. Read Feature specification from `features.json` and `validation_contract.md`.
2. Implement functionality: write code, modify files, create tests.
3. Local self-validation: run lint, typecheck, unit tests.
4. Git commit with clear message (conventional commits).
5. Fill Handoff report.

**Lifecycle:**

```
Worker starts (fresh CLI instance)
  1. Load system prompt (worker.md)
  2. Read Feature spec + contract section
  3. Read previous Handoff (if exists)
  4. Implement (edit files, write code, write tests)
  5. Self-validate (lint + typecheck + test)
  6. Git commit
  7. Fill Handoff report -> exit
```

**Handoff Report Schema:**

```json
{
  "feature_id": "F003",
  "worker_id": "worker-abc123",
  "timestamp": "2026-05-12T14:30:00Z",
  "status": "completed | partial | failed",
  "implemented": ["Added UserService.create() method", "Added corresponding unit tests"],
  "not_implemented": ["Error handling middleware not completed"],
  "commands_run": [
    {"cmd": "npm test", "exit_code": 0},
    {"cmd": "npm run lint", "exit_code": 0}
  ],
  "issues_discovered": ["Database migration needs manual execution"],
  "procedures_followed": true,
  "files_changed": ["src/services/user.ts", "tests/user.test.ts"],
  "lines_added": 120,
  "lines_removed": 15
}
```

**Quantified Gates:**

| Operation | Acceptance Criteria |
|-----------|-------------------|
| Code quality | lint 0 errors, typecheck 0 errors |
| Testing | New code coverage >= 80%, all existing tests pass |
| Handoff | 5 required fields (status, implemented, commands_run, issues, procedures_followed) all non-empty |
| Git | Each commit has clear message following conventional commits |
| Time | Single Feature execution <= estimated time x 1.5 |
| Context isolation | Worker does NOT hold previous Worker's conversation history |

### 4.3 Validator

**Responsibilities:**

1. Check each assertion in the Validation Contract for the assigned Feature.
2. Perform adversarial code review (quality, architecture, security, bugs).
3. Run full test suite and verify end-to-end behavior.
4. Generate structured validation report.

**Key Principles:**

- **Fresh context**: Independent CLI instance, never saw the implementation process.
- **Adversarial mindset**: Actively seeks problems, does not confirm decisions.
- **Contract as ground truth**: Only assertion pass counts as pass.

**Lifecycle:**

```
Validator starts (fresh CLI instance)
  1. Load system prompt (validator.md)
  2. Read contract assertions for assigned Feature
  3. Read Worker's Handoff report
  4. Check each assertion (read code + run tests + check behavior)
  5. Perform code review (quality, security, architecture)
  6. Run full test suite
  7. Generate validation report -> exit
```

**Validation Report Schema:**

```json
{
  "feature_id": "F003",
  "validator_id": "validator-xyz789",
  "timestamp": "2026-05-12T15:00:00Z",
  "verdict": "pass | fail | partial",
  "assertion_results": [
    {"id": "A003-1", "description": "Create user returns 201", "status": "pass"},
    {"id": "A003-2", "description": "Duplicate email returns 409", "status": "fail", "evidence": "Actually returns 500"}
  ],
  "pass_rate": 0.8,
  "code_review_issues": [
    {"severity": "high", "file": "src/services/user.ts", "line": 42, "description": "SQL injection risk"}
  ],
  "test_results": {"total": 12, "passed": 11, "failed": 1},
  "fix_suggestions": ["Use parameterized query in user.ts:42"],
  "overall_assessment": "80% assertion pass rate, 1 high-severity issue requires fix"
}
```

**Quantified Gates:**

| Operation | Acceptance Criteria |
|-----------|-------------------|
| Assertion checking | 100% assertions checked, each with explicit pass/fail + evidence |
| Code review | Issue discovery density >= 1 issue/100 LOC new code |
| Test execution | Full test suite run, pass rate recorded |
| Report quality | Verdict consistent with assertion pass rate, fix_suggestions actionable |
| Context isolation | Validator does NOT read Worker conversation history |

---

## 5. Shared State & File System Design

### 5.1 Directory Structure

```
.mission/
├── mission.json              # Mission metadata (goal, status, created_at)
├── requirements.md           # Structured requirements document
├── features.json             # Feature list + status
├── validation_contract.md    # Validation contract (all assertions)
├── handoffs/
│   ├── F001_handoff.json
│   ├── F002_handoff.json
│   └── ...
├── validations/
│   ├── F001_validation.json
│   ├── F002_validation.json
│   └── ...
├── logs/
│   ├── orchestrator.jsonl    # Orchestrator operation log
│   ├── worker_*.jsonl        # Worker instance logs
│   └── validator_*.jsonl     # Validator instance logs
├── budget.json               # Token/cost tracking
└── config.json               # Mission-level config (model, retry strategy, workspace mode)
```

### 5.2 features.json Schema

```json
{
  "mission_id": "M001",
  "features": [
    {
      "id": "F001",
      "title": "User Registration API",
      "description": "Implement POST /api/users endpoint...",
      "status": "completed | in_progress | pending | failed | blocked | skipped",
      "order": 1,
      "depends_on": [],
      "assigned_worker": "worker-abc123",
      "assigned_validator": "validator-xyz789",
      "retry_count": 0,
      "assertion_ids": ["A001-1", "A001-2", "A001-3"],
      "estimated_time_minutes": 60,
      "actual_time_minutes": 45
    }
  ]
}
```

### 5.3 State Transitions

```
pending -> in_progress -> completed
                      \-> failed -> in_progress (retry, max 3)
                                \-> blocked (human escalation, retry exceeded)
```

### 5.4 Quantified Gates

| Property | Acceptance Criteria |
|----------|-------------------|
| Completeness | Every Feature has corresponding handoff + validation files |
| Consistency | Feature status in features.json matches file existence |
| Traceability | Every JSON file contains timestamp and agent_id |
| Atomicity | State changes via atomic writes, no race conditions |

---

## 6. Orchestration Engine Design (Python)

### 6.1 Core Loop

```python
class MissionEngine:
    def run_mission(self, mission_dir: str):
        config = load_config(mission_dir)

        # Phase 1: Orchestrator clarifies + plans
        run_orchestrator_phase(mission_dir, "planning")

        # Phase 2: Human approval
        await_human_approval(mission_dir)

        # Phase 3: Serial Feature execution
        for feature in get_pending_features(mission_dir):
            update_status(mission_dir, feature.id, "in_progress")
            run_worker(mission_dir, feature)

            verdict = run_validator(mission_dir, feature)

            if verdict == "fail" and feature.retry_count < MAX_RETRIES:
                create_fix_feature(mission_dir, feature)
            elif verdict == "fail":
                block_feature(mission_dir, feature)  # Human escalation

        # Phase 4: Final validation
        run_final_validation(mission_dir)
```

### 6.2 CLI Instance Management

```python
def run_agent(role: str, mission_dir: str, feature_id: str) -> AgentResult:
    """Launch a Claude Code CLI instance for the given role.

    CLI invocation strategy: use `claude -p <prompt>` (non-interactive print mode)
    with prompt piped via stdin. The exact CLI flags will be validated against the
    installed Claude Code version at runtime. Output is captured from stdout;
    structured data (handoff/validation reports) is extracted by parsing the CLI
    output or by instructing the agent to write JSON files directly to .mission/.
    """
    prompt_template = load_prompt(f"prompts/{role}.md")
    prompt = render_template(prompt_template, mission_dir, feature_id)

    # The agent is instructed to write its structured output to a known file path
    # (e.g., .mission/handoffs/F001_handoff.json) so we don't rely on CLI output parsing.
    process = subprocess.Popen(
        ["claude", "-p"],  # non-interactive mode; prompt via stdin
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd=mission_dir,
    )
    process.stdin.write(prompt.encode())
    process.stdin.close()

    return monitor_and_collect(
        process,
        timeout=get_timeout(mission_dir, feature_id) * 1.5,
    )
```

### 6.3 Quantified Gates

| Property | Acceptance Criteria |
|----------|-------------------|
| Determinism | Same input state -> same dispatch decision (no random branching) |
| Fault tolerance | CLI crash captured and logged without losing Mission state |
| Recoverability | Mission resumable from last completed Feature after interruption |
| Timeout protection | Single Feature auto-terminated at 2x estimated time |
| Log completeness | Every operation step has timestamp + duration |

---

## 7. Prompt Engineering Design

### 7.1 Three Core Prompt Templates

**prompts/orchestrator.md:**
- Role: Mission coordinator
- Input: Current Mission state, user requirements
- Output: JSON structures (features.json / validation_contract.md)
- Constraints: No code writing, no implementation, planning and contracts only
- Self-check: Evaluate feature granularity and assertion coverage after generation

**prompts/worker.md:**
- Role: Feature implementer
- Input: Feature description + contract section + previous Handoff
- Output: Code changes + Handoff JSON
- Constraints: Strictly within Feature scope, no scope creep
- Checklist: lint -> typecheck -> test -> commit -> handoff

**prompts/validator.md:**
- Role: Adversarial verifier, goal is to find problems in implementation
- Input: Contract + code + Handoff
- Output: Validation report JSON
- Constraints: Assertions as ground truth, no "looks fine"
- Mindset: Assume implementation has defects, actively seek evidence

### 7.2 Prompt Version Control

Each prompt template is versioned and tracked in git. Changes to prompts are logged with rationale. A/B testing of prompt variants is supported through config.json.

---

## 8. Mission Control Web Console

### 8.1 Tech Stack

- **Backend**: Python FastAPI (same process as orchestration engine)
- **Frontend**: React + TypeScript + TailwindCSS
- **Real-time**: WebSocket push for state updates
- **Data source**: Direct read from `.mission/` directory files

### 8.2 Core Views

**1. Dashboard (Bird's Eye View)**

```
+-------------------------------------------------------------+
|  Mission: "Build User Management System"    Status: Running  |
|  Progress: ████████░░░░░░ 8/14 Features   Runtime: 4h 23m   |
|  Tokens: 2.1M / Budget 5M               Cost: $12.40       |
+-------------------------------------------------------------+
|  Active Agent:                                              |
|  [W] Worker-7 (F008: Permission Module)    Running 23m      |
|  Last step: F007 validation passed                          |
+-------------------------------------------------------------+
|  Feature Timeline:                                          |
|  F001 [ok] F002 [ok] F003 [ok] F004 [ok] F005 [ok]        |
|  F006 [ok] F007 [ok] F008 [~~] F009 [  ] F010 [  ]        |
|  F011 [  ] F012 [  ] F013 [  ] F014 [  ]                  |
|  [ok]=pass [~~]=running [!!]=fail [  ]=pending [??]=blocked|
+-------------------------------------------------------------+
```

**2. Feature Detail Page**
- Assertion pass rate ring chart
- Full Worker Handoff content
- Validator report + issue list
- Code change diff (from git log)
- Retry history

**3. Validation Contract View**
- Matrix view: Feature x Assertion
- Color-coded pass/fail
- Aggregate pass rate statistics

**4. Real-time Log Stream**
- Rolling stdout/stderr from each Agent instance
- Filter by role (Orchestrator/Worker/Validator)

### 8.3 Quantified Gates

| Property | Acceptance Criteria |
|----------|-------------------|
| Real-time latency | State change to UI reflection <= 5s |
| Completeness | All `.mission/` file content has corresponding UI display |
| Operability | Human intervention triggerable from UI (pause/resume/skip Feature) |
| Recoverability | Page refresh does not lose state |
| Async support | Mission continues after browser close; history viewable on return |

---

## 9. Error Handling & Self-Healing

### 9.1 Error Classification

| Error Type | Example | Strategy |
|-----------|---------|----------|
| Worker execution failure | CLI crash, timeout, compile error | Log -> Orchestrator evaluates -> retry or re-decompose Feature |
| Validation failure | Assertion fail, test fail | Generate Fix Feature -> new Worker fixes -> re-validate |
| Missing Handoff | Worker did not fill report | Mark Feature blocked -> human inspection |
| Budget exceeded | Token consumption exceeds threshold | Pause Mission -> notify user -> await decision |
| Model API error | Rate limit, service unavailable | Exponential backoff retry (max 3) -> mark failed |

### 9.2 Self-Healing Flow

```
Validation failure
  -> Orchestrator analyzes failure cause
  -> Generate Fix Feature (scope <= original change x 150%)
  -> Fix Feature enters normal serial queue
  -> Re-validate
     -> Pass -> continue
     -> Still fail
        -> retry_count < 3 -> Fix again
        -> retry_count >= 3 -> Mark blocked, human escalation
  -> Total Fix Features <= original Feature count x 50%
```

### 9.3 Human Intervention Points

| ID | Trigger | Action |
|----|---------|--------|
| M1 | Mission Plan ready | User must approve before execution begins |
| M2 | Budget threshold exceeded | User decides: increase budget or terminate |
| M3 | Feature blocked (retry exceeded) | User inspects and decides: skip, rewrite scope, or manual fix |
| M4 | Requirements change mid-Mission | User updates contract; Orchestrator re-plans affected Features |
| M5 | Mission crashed | User decides: resume from checkpoint or restart |

### 9.4 Quantified Gates

| Property | Acceptance Criteria |
|----------|-------------------|
| Self-heal success rate | Mission completion without human intervention >= 70% (baseline) |
| Error recovery latency | Error detected to fix start <= 60s (automated path) |
| State consistency | `.mission/` files usable and consistent after any interruption |
| Human notification latency | Blocked status to Mission Control display <= 10s |

---

## 10. Project Structure

```
mission/
├── engine/                       # Python orchestration engine
│   ├── __init__.py
│   ├── mission_engine.py         # Core scheduling loop
│   ├── agent_manager.py          # CLI instance management (launch/monitor/terminate)
│   ├── state_manager.py          # Shared state read/write (features.json etc.)
│   ├── budget_tracker.py         # Token/cost tracking
│   └── config.py                 # Configuration loading
├── prompts/                      # Prompt templates (thick prompt layer)
│   ├── orchestrator.md           # Orchestrator system prompt
│   ├── worker.md                 # Worker system prompt
│   └── validator.md              # Validator system prompt
├── web/                          # Mission Control frontend
│   ├── package.json
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── Dashboard.tsx     # Bird's eye view
│   │   │   ├── FeatureDetail.tsx # Feature detail
│   │   │   ├── ContractView.tsx  # Validation contract matrix
│   │   │   └── LogStream.tsx     # Real-time logs
│   │   └── hooks/
│   │       └── useWebSocket.ts   # WebSocket connection
│   └── tailwind.config.js
├── server/                       # Mission Control backend
│   ├── app.py                    # FastAPI application
│   ├── routes/
│   │   ├── mission.py            # Mission CRUD API
│   │   ├── features.py           # Feature status API
│   │   ├── logs.py               # Log stream API
│   │   └── control.py            # Human intervention API
│   └── websocket.py              # WebSocket manager
├── schemas/                      # JSON Schema definitions
│   ├── feature.json
│   ├── handoff.json
│   ├── validation_report.json
│   └── mission.json
├── tests/                        # Tests
│   ├── test_engine.py
│   ├── test_agent_manager.py
│   ├── test_state_manager.py
│   └── test_api.py
├── docs/
│   └── superpowers/
│       └── specs/
├── pyproject.toml
├── Makefile
└── README.md
```

---

## 11. Implementation Roadmap

### Phase 1: Core Loop (2-3 weeks)

- Minimal orchestration engine loop
- Prompt templates v1 (orchestrator.md, worker.md, validator.md)
- File system state management
- CLI instance management (launch, monitor, collect output)
- End-to-end run with a simple Mission

**Delivery gate:** One real Mission completes Worker-Validator cycle; contract assertion first-pass rate >= 50%.

### Phase 2: Validation System (1-2 weeks)

- Validation contract template refinement
- Validator prompt optimization
- Self-healing and retry logic
- Error handling hardening

**Delivery gate:** Contract first-pass rate >= 60%; self-heal success rate >= 50%.

### Phase 3: Mission Control (2 weeks)

- FastAPI backend with REST + WebSocket
- React frontend Dashboard
- Real-time state push
- Human intervention API (pause/resume/skip)

**Delivery gate:** Dashboard displays real-time state with latency <= 5s; human intervention supported.

### Phase 4: Production Hardening (2-3 weeks)

- Configuration system (model selection, budget strategy, workspace mode)
- Logging and observability
- End-to-end integration tests
- Performance optimization

**Delivery gate:** Full config system; Mission completion without human intervention >= 70%; team-ready.

---

## 12. Future Optimization Outlook

### 12.1 Multi-Model Support

- Role-model matching: slow reasoning model for Orchestrator, fast code-fluent model for Worker, strict instruction-following model for Validator
- Model-agnostic interfaces: swap models without code changes
- Cross-provider validation: use different providers for Worker vs Validator to avoid training data bias

### 12.2 Parallel Read-Only Operations

- Allow parallel execution for read-only tasks: codebase exploration, API research, documentation reading, validation review
- Maintain serial execution for write operations

### 12.3 User-Testing Validator (Computer Use)

- Add UI testing capability via computer-use integration
- QA-engineer-style validation: launch app, navigate, fill forms, click buttons
- Complement Scrutiny Validator for full-stack coverage

### 12.4 Advanced Prompt Engineering

- A/B testing framework for prompt variants
- Automatic prompt optimization based on validation outcomes
- Prompt versioning with rollback capability

### 12.5 Knowledge Accumulation

- Mission outcome database: track which patterns succeed/fail
- Adaptive planning: Orchestrator learns from past Missions
- Skill library: reusable validated code patterns across Missions

### 12.6 Long-Running Mission Support

- Target: stable runs of 16+ hours (matching Factory's benchmark)
- Checkpoint and resume at any Feature boundary
- Budget-aware scheduling: pause when API limits approached, resume when available

---

## 13. Design Principles Summary

> "Architecture guarantees discipline. Models provide intelligence. The system evolves as models evolve."

1. **Serial over parallel** for write operations — correctness compounds.
2. **Clean context per agent** — no attention decay, no sunk-cost bias.
3. **Contract before code** — define "done" before starting.
4. **Forced written handoffs** — never rely on agent memory.
5. **Adversarial validation** — Validator actively seeks problems.
6. **Thick prompts, thin code** — intelligence in prompts, bookkeeping in code.
7. **Model-agnostic by design** — swap models without code changes.
8. **Quantified gates at every stage** — no vague "done", only measurable criteria.
