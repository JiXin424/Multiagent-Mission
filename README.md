[中文](./README.zh-CN.md) | **English**

# Multiagent-Mission

Multi-agent orchestration system powered by LLM. Three specialized roles — **Orchestrator**, **Worker**, and **Validator** — collaborate to decompose a goal into features, implement them sequentially, and validate the results.

```
User Goal
   │
   ▼
┌─────────────┐     features.json      ┌──────────┐     code + handoff     ┌───────────┐
│ Orchestrator │ ─────────────────────▶ │  Worker  │ ─────────────────────▶ │ Validator │
│  (plan)      │                        │ (implement)│                      │ (verify)  │
└─────────────┘                        └──────────┘                        └───────────┘
                                             │                                  │
                                             └──────── serial loop ─────────────┘
                                                next feature inherits
                                                previous feature's codebase
```

## Quick Start

### Prerequisites

- Node.js >= 18
- pnpm >= 8

### Install & Build

```bash
cd mission
pnpm install
pnpm build
```

### Configure API Key

Mission uses the Anthropic SDK. Set your API key via environment variable:

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

If you use a custom endpoint (e.g. a proxy or compatible API), set:

```bash
export ANTHROPIC_BASE_URL="https://your-proxy.example.com"
```

### Run a Mission

```bash
# Run with a goal string (auto-approve mode)
pnpm mission "Build a REST API with user authentication"

# Interactive REPL mode
pnpm mission

# Start the Mission Control dashboard
pnpm mission serve
```

### Example Output

```
  ◆ Mission v0.1  Multi-Agent Orchestration

  Planning...
  Plan — 3 features:
    F001 User model and database schema
    F002 REST API endpoints
    F003 Authentication middleware

  Executing...

  ── Result ──────────────────────────
  ✓ F001 User model and database schema [completed]
  ✓ F002 REST API endpoints [completed]
  ✓ F003 Authentication middleware [completed]

  Mission M2aecb511 — Build a REST API with user authentication
  3 passed out of 3 features
  All features completed successfully.

  ── Summary ──────────────────────────
  Successfully built a REST API with user authentication. Created Express.js
  server with /api/auth/register and /api/auth/login endpoints, JWT-based
  authentication middleware, and SQLite database with Users table.
  To use: run `npm start` to launch the server on port 3000.

  Files changed:
    src/server.js +120
    src/middleware/auth.js +45
    src/models/user.js +60

  Validation: 15/15 assertions passed, 18/18 tests passed

  Duration: 4m 30s total (orchestrator 25s, worker 2m 50s, validator 1m 15s)
  Tokens:  42.1k total (in 30.2k / out 11.9k)
```

## Configuration

Create `.mission/config.json` in your project root (where you run `pnpm mission`):

```json
{
  "model": "claude-sonnet-4-20250514",
  "api_key": "",
  "base_url": "",
  "max_retries": 3,
  "budget_usd": 10.0,
  "prompt_dir": "prompts",
  "role_models": {
    "orchestrator": "claude-sonnet-4-20250514",
    "worker": "claude-sonnet-4-20250514",
    "validator": "claude-haiku-4-5-20251001"
  }
}
```

| Field | Default | Description |
|-------|---------|-------------|
| `model` | `glm-5-turbo` | Default LLM model for all roles |
| `api_key` | `""` | API key (falls back to `ANTHROPIC_API_KEY` env var) |
| `base_url` | `""` | Custom API endpoint (falls back to `ANTHROPIC_BASE_URL` env var) |
| `max_retries` | `3` | Max validation retries per feature before blocking |
| `budget_usd` | `10.0` | Budget cap in USD |
| `prompt_dir` | `"prompts"` | Directory for custom agent prompt templates |
| `role_models` | `{}` | Override model per role (`orchestrator`, `worker`, `validator`) |

If `.mission/config.json` does not exist, the engine uses defaults and reads credentials from environment variables.

### Custom Prompt Templates

Place `<role>.md` files in the `prompt_dir` directory (default: `prompts/`) to override the built-in system prompts:

```
your-project/
├── .mission/config.json
└── prompts/
    ├── orchestrator.md
    ├── worker.md
    └── validator.md
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Engine | TypeScript, Anthropic SDK, Zod |
| Server | Fastify (REST + WebSocket) |
| Frontend | React 18, TypeScript, TailwindCSS, Vite |
| Monorepo | pnpm workspaces, Turborepo |
| Testing | Vitest |

## Project Structure

```
mission/
├── packages/
│   ├── shared/     # @mission/shared — Zod schemas & types
│   ├── engine/     # @mission/engine — core orchestration (agents, state, budget, events)
│   ├── server/     # @mission/server — Fastify REST + WebSocket + CLI entry point
│   └── web/        # @mission/web — React Mission Control dashboard
├── turbo.json
└── package.json
```

## Commands

```bash
pnpm install            # Install dependencies
pnpm build              # Build all packages (Turborepo)
pnpm test               # Run all tests
pnpm mission "goal"     # Run a mission (auto-approve, then enter REPL)
pnpm mission            # Start interactive REPL
pnpm mission serve      # Start Mission Control at localhost:9000
pnpm mission status     # Show current mission status
```

## API Endpoints

Start the server with `pnpm mission serve`, then access:

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mission` | Current mission metadata |
| GET | `/api/features` | All features with status |
| GET | `/api/features/:id` | Feature detail with handoff + validation |
| GET | `/api/contract` | Validation contract |
| GET | `/api/budget` | Budget and token usage summary |
| GET | `/api/control/status` | Engine running state |
| POST | `/api/control/run` | Start a mission (`{ goal, auto_approve }`) |
| POST | `/api/control/reset` | Reset mission state |
| WS | `/ws` | Real-time agent event stream |

## `.mission/` Directory

The engine creates and manages this directory as its sole state store:

```
.mission/
├── config.json              # Mission configuration
├── mission.json             # Mission metadata (id, goal, status)
├── features.json            # Feature list with statuses
├── validation_contract.md   # Validation assertions
├── handoffs/                # Worker handoff reports per feature
├── validations/             # Validator reports per feature
├── logs/                    # Agent execution logs (JSONL)
└── memory/                  # Mission history for cross-run context
```

## Architecture

1. **Agent loop** — `Agent.run()`: streaming Anthropic API calls with tool-use turns
2. **Serial feature execution** — Features run one-by-one; each Worker inherits the full codebase
3. **File-based state** — `.mission/` directory is the sole inter-agent communication channel
4. **Validation gate** — Validator checks each feature; failures retry up to `max_retries`
5. **Streaming summary** — After completion, an LLM generates a natural-language summary streamed to the terminal

## Development

```bash
pnpm build                  # Build all packages
pnpm test                   # Run all tests (Vitest)

# Watch mode per package
pnpm dev:engine             # @mission/engine
pnpm dev:server             # @mission/server
pnpm dev:web                # @mission/web (Vite dev server)
```

## License

Private
