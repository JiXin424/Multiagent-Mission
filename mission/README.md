# Mission

Multi-agent orchestration system powered by LLM agents. Three specialized roles — **Orchestrator**, **Worker**, and **Validator** — collaborate to decompose a goal into features, implement them sequentially, and validate the results.

## Architecture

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

**Key design decisions:**

- **Three-role agent model** — Orchestrator decomposes, Worker implements, Validator checks
- **Serial execution** — Features run one-by-one; each Worker inherits the full codebase from the previous
- **File-based state** — `.mission/` directory is the sole communication medium between agents
- **Validation-first** — Validation contracts are written before any implementation code
- **Retry with backoff** — Failed validations retry up to `max_retries` before marking a feature as blocked

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Engine | TypeScript, Anthropic SDK, Zod |
| Server | Fastify (REST + WebSocket) |
| Frontend | React 18, TypeScript, TailwindCSS, Vite |
| Monorepo | pnpm workspaces, Turborepo |
| Testing | Vitest |

## Packages

| Package | Description |
|---------|-------------|
| `@mission/shared` | Shared Zod schemas and types |
| `@mission/engine` | Core orchestration engine, agents, state management |
| `@mission/server` | Fastify server with REST API + WebSocket |
| `@mission/web` | React SPA — Mission Control dashboard |

## Quick Start

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Start Mission Control dashboard
pnpm mission serve

# Run a mission (interactive REPL)
pnpm mission "Build a REST API with user authentication"

# Check mission status
pnpm mission status
```

## Configuration

Place a `.mission/config.json` in your project root:

```json
{
  "model": "claude-sonnet-4-20250514",
  "max_retries": 3,
  "budget_usd": 10.0,
  "role_models": {
    "orchestrator": "claude-sonnet-4-20250514",
    "worker": "claude-sonnet-4-20250514",
    "validator": "claude-haiku-4-5-20251001"
  }
}
```

The engine also reads `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` from the environment.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mission` | Current mission metadata |
| GET | `/api/features` | All features with status summary |
| GET | `/api/features/:id` | Feature detail with handoff + validation |
| GET | `/api/contract` | Validation contract |
| GET | `/api/budget` | Budget usage summary |
| GET | `/api/control/status` | Engine running state |
| POST | `/api/control/run` | Start a new mission (`{ goal, auto_approve }`) |
| POST | `/api/control/reset` | Reset mission state |
| WS | `/ws` | Real-time agent event stream |

## Development

```bash
# Build in watch mode (individual packages)
pnpm dev:engine    # @mission/engine
pnpm dev:server    # @mission/server
pnpm dev:web       # @mission/web (Vite dev server)

# Run tests
pnpm test          # All packages via Turborepo
```

## `.mission/` Directory Structure

```
.mission/
├── config.json                      # Mission configuration
├── mission.json                     # Mission metadata (id, goal, status)
├── features.json                    # Feature list with statuses
├── validation_contract.md           # Validation contract
├── handoffs/
│   └── F001_handoff.json            # Worker handoff reports
├── validations/
│   └── F001_validation.json         # Validator reports
├── logs/
│   └── budget.json                  # Budget tracking log
└── memory/
    └── index.json                   # Mission history summaries
```

## License

Private
