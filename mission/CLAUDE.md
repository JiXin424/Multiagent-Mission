# CLAUDE.md — Mission

## Project Overview

Mission is a multi-agent orchestration system. Three LLM-powered roles (Orchestrator, Worker, Validator) decompose a goal into features, implement them serially, and validate results. Built as a TypeScript monorepo.

## Tech Stack

- TypeScript + Node.js (ESM)
- Anthropic SDK (`@anthropic-ai/sdk`) for LLM calls
- Zod for schema validation
- Fastify (server), React 18 + TailwindCSS (frontend)
- pnpm workspaces + Turborepo (monorepo)
- Vitest for testing

## Directory Structure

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
pnpm install          # Install dependencies
pnpm build            # Build all packages (Turborepo)
pnpm test             # Run all tests
pnpm mission serve    # Start Mission Control at localhost:9000
pnpm mission "goal"   # Run a mission
pnpm mission status   # Show current mission status
```

## Key Files

| File | Purpose |
|------|---------|
| `packages/engine/src/engine.ts` | `MissionEngine` — plan → approve → execute loop |
| `packages/engine/src/agents/base.ts` | `Agent` base class — streaming LLM loop with tool use |
| `packages/engine/src/agents/orchestrator.ts` | OrchestratorAgent — decomposes goal into features |
| `packages/engine/src/agents/worker.ts` | WorkerAgent — implements a single feature |
| `packages/engine/src/agents/validator.ts` | ValidatorAgent — validates implementation |
| `packages/engine/src/state.ts` | `StateManager` — reads/writes `.mission/` directory |
| `packages/engine/src/config.ts` | Loads `.mission/config.json` with Zod defaults |
| `packages/shared/src/types.ts` | All shared schemas (Feature, HandoffReport, ValidationReport, etc.) |
| `packages/server/src/cli.ts` | CLI entry point with interactive REPL |
| `packages/server/src/routes.ts` | REST API routes |
| `packages/server/src/websocket.ts` | WebSocket real-time event stream |

## Architecture

1. **Agent loop**: `Agent.run()` in `base.ts` — streaming Anthropic API calls with tool-use turns
2. **Serial feature execution**: Features run one-by-one; each Worker inherits the full codebase
3. **File-based state**: `.mission/` directory is the sole inter-agent communication channel
4. **Validation gate**: Validator checks each feature; failures retry up to `max_retries`

## Documentation Constraint

When adding or modifying features, you MUST keep `README.md` and `CLAUDE.md` in sync. Specifically:

- **New modules, packages, or API endpoints** → update README (API table, directory structure, etc.) and CLAUDE.md (Key Files table)
- **Changed commands or configuration** → update both docs
- **New architectural concepts** → update both Architecture sections

Do not treat documentation updates as optional. Code changes that leave docs stale are incomplete.

## Testing

- Tests use Vitest with mocked Anthropic SDK calls (no real API keys needed)
- Agent calls are mocked at the `Anthropic` constructor level
- State tests use temporary directories via `StateManager`
