# Phase 3: Mission Control Web Console — Design Specification

> **Date**: 2026-05-12
> **Status**: Approved
> **Depends on**: Phase 1 (Core Loop) — completed

---

## 1. Goal

Provide real-time visualization of Mission state from `.mission/` directory files. A developer runs `python3 main.py serve` and sees live mission progress in the browser.

## 2. Architecture

```
┌─────────────────────────────────────────┐
│  Browser (React SPA)                    │
│  ├── Dashboard (mission overview)       │
│  ├── Feature timeline                   │
│  └── Feature detail + validation        │
└──────────────┬──────────────────────────┘
               │ REST + WebSocket
┌──────────────┴──────────────────────────┐
│  FastAPI Server (mission/server/)       │
│  ├── REST API (read .mission/ files)    │
│  ├── WebSocket (push state changes)     │
│  └── Static file serving (React build)  │
└──────────────┬──────────────────────────┘
               │ reads
┌──────────────┴──────────────────────────┐
│  .mission/ directory                    │
│  mission.json, features.json,           │
│  handoffs/, validations/,               │
│  validation_contract.md                 │
└─────────────────────────────────────────┘
```

### Key Decisions

1. **Server reads files, not engine state** — Server is a passive observer. It reads `.mission/` JSON files via StateManager. No direct coupling to MissionEngine runtime.
2. **WebSocket polls files** — Server watches `.mission/` directory for changes (polling every 1s). On change, pushes full state snapshot to connected clients.
3. **SPA served from FastAPI** — In production, FastAPI serves the built React app. In dev, Vite dev server proxies API calls.
4. **No auth for now** — Local development tool. Auth is a future concern.

## 3. Backend: REST API

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mission` | Mission metadata (id, goal, status, approved) |
| GET | `/api/features` | Feature list with statuses |
| GET | `/api/features/{id}` | Feature detail + handoff + validation |
| GET | `/api/contract` | Validation contract markdown |
| POST | `/api/control/approve` | Approve the mission |
| GET | `/api/logs` | Recent log entries from .mission/logs/ |
| WebSocket | `/ws` | Real-time state push |

### Response Schemas

```json
// GET /api/mission
{
  "id": "M001",
  "goal": "Build calculator",
  "status": "running",
  "approved": true,
  "created_at": "2026-05-12T12:00:00Z"
}

// GET /api/features
{
  "mission_id": "M001",
  "features": [
    {
      "id": "F001",
      "title": "Calculator",
      "description": "...",
      "status": "completed",
      "order": 1,
      "retry_count": 0,
      "estimated_time_minutes": 60
    }
  ],
  "summary": { "total": 2, "completed": 1, "pending": 1, "failed": 0, "blocked": 0 }
}

// GET /api/features/F001
{
  "feature": { ... },
  "handoff": { "status": "completed", "implemented": [...], "files_changed": [...] },
  "validation": { "verdict": "pass", "pass_rate": 1.0, "assertion_results": [...] }
}
```

### WebSocket Protocol

Server sends JSON messages on state change:
```json
{ "type": "state_update", "mission": {...}, "features": [...], "summary": {...} }
```

Client can send:
```json
{ "type": "subscribe" }  // initial handshake, triggers full state push
```

### File Watching Strategy

Poll `.mission/` directory every 1 second. Compare file mtimes to detect changes. On change, push new state to all WebSocket clients.

## 4. Frontend: React SPA

### Tech Stack
- React 18 + TypeScript
- Vite (dev server + build)
- TailwindCSS 3 (styling)
- No state management library — useState + WebSocket context

### Pages

**Dashboard (single page, no routing needed)**

```
┌──────────────────────────────────────────────────────┐
│ Mission: "Build calculator"     Status: ● Running    │
│ Progress: ████████░░ 2/4 Features                   │
└──────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────┐
│ Feature Timeline                                     │
│ F001 [✓] Calculator core      8m/60m                │
│ F002 [▶] Test suite           3m/60m                │
│ F003 [○] Documentation                             │
│ F004 [○] Edge cases                                │
│                                                      │
│ [✓]=pass [▶]=running [✗]=fail [○]=pending [!]=blocked│
└──────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────┐
│ Validation Contract (F001 selected)                  │
│ A001-1: Returns correct sum         [PASS]          │
│ A001-2: Handles negative numbers    [PASS]          │
│ A001-3: Type validation             [PASS]          │
└──────────────────────────────────────────────────────┘
```

### Components

| Component | Purpose |
|-----------|---------|
| `App` | Root layout, WebSocket connection |
| `MissionHeader` | Mission goal, status badge, progress bar |
| `FeatureTimeline` | List of features with status indicators |
| `FeatureDetail` | Selected feature: handoff + validation + assertions |
| `ContractView` | Assertion pass/fail matrix |
| `StatusBadge` | Color-coded status indicator (reusable) |

### Color Scheme

- Completed/pass: green
- Running/in-progress: blue (pulsing animation)
- Failed: red
- Pending: gray
- Blocked: orange

## 5. File Structure

```
mission/
├── server/
│   ├── __init__.py
│   ├── app.py            # FastAPI app factory, static file serving
│   ├── routes.py         # All REST endpoints
│   ├── websocket.py      # WebSocket manager + file watcher
│   └── deps.py           # Shared dependencies (StateManager factory)
├── web/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── types.ts       # TypeScript interfaces matching Python models
│       ├── hooks/
│       │   └── useWebSocket.ts
│       └── components/
│           ├── MissionHeader.tsx
│           ├── FeatureTimeline.tsx
│           ├── FeatureDetail.tsx
│           ├── ContractView.tsx
│           └── StatusBadge.tsx
```

## 6. CLI Integration

Add `serve` subcommand to `main.py`:

```bash
python3 main.py serve [--workdir .] [--port 8000]
```

This starts the FastAPI server pointing at the given workdir.

## 7. Delivery Gates

| Property | Acceptance Criteria |
|----------|-------------------|
| Real-time latency | State change to UI reflection <= 5s |
| Completeness | All .mission/ data has corresponding UI display |
| Approve action | Mission can be approved from web UI |
| Refresh resilience | Page refresh preserves state (reads from server) |
| Async support | Mission continues after browser close |

## 8. Scope Exclusions (Future)

- Authentication / authorization
- Pause/resume/skip features during execution
- Log streaming (file-based logs don't exist yet)
- Budget tracking UI
- Multiple mission support
