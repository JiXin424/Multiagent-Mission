**中文** | [English](./README.md)

# Multiagent-Mission

基于 LLM 的多智能体编排系统。三个专业化角色 — **Orchestrator（编排者）**、**Worker（执行者）** 和 **Validator（验证者）** — 协同将目标拆解为功能特性，逐步实现并验证结果。

```
用户目标
   │
   ▼
┌─────────────┐     features.json      ┌──────────┐     代码 + 交接报告     ┌───────────┐
│ Orchestrator │ ─────────────────────▶ │  Worker  │ ─────────────────────▶ │ Validator │
│  (规划)      │                        │ (实现)    │                        │ (验证)    │
└─────────────┘                        └──────────┘                        └───────────┘
                                             │                                  │
                                             └──────── 串行循环 ────────────────┘
                                                下一个 feature 继承
                                                上一个 feature 的完整代码库
```

## 快速开始

### 环境要求

- Node.js >= 18
- pnpm >= 8

### 安装与构建

```bash
cd mission
pnpm install
pnpm build
```

### 配置 API Key

Mission 使用 Anthropic SDK。通过环境变量设置 API Key：

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

如果使用自定义端点（如代理或兼容 API），设置：

```bash
export ANTHROPIC_BASE_URL="https://your-proxy.example.com"
```

### 运行 Mission

```bash
# 直接传入目标运行（自动审批模式）
pnpm mission "构建一个带用户认证的 REST API"

# 交互式 REPL 模式
pnpm mission

# 启动 Mission Control 仪表盘
pnpm mission serve
```

### 输出示例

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

  Mission M2aecb511 — 构建一个带用户认证的 REST API
  3 passed out of 3 features
  All features completed successfully.

  ── Summary ──────────────────────────
  已成功构建带用户认证的 REST API。创建了 Express.js 服务器，包含 /api/auth/register
  和 /api/auth/login 端点、基于 JWT 的认证中间件以及 SQLite 用户表。
  使用方式：运行 `npm start` 启动服务器，默认端口 3000。

  Files changed:
    src/server.js +120
    src/middleware/auth.js +45
    src/models/user.js +60

  Validation: 15/15 assertions passed, 18/18 tests passed

  Duration: 4m 30s total (orchestrator 25s, worker 2m 50s, validator 1m 15s)
  Tokens:  42.1k total (in 30.2k / out 11.9k)
```

## 配置

在项目根目录（运行 `pnpm mission` 的位置）创建 `.mission/config.json`：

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

| 字段 | 默认值 | 说明 |
|------|--------|------|
| `model` | `glm-5-turbo` | 所有角色使用的默认 LLM 模型 |
| `api_key` | `""` | API Key（未设置时读取 `ANTHROPIC_API_KEY` 环境变量） |
| `base_url` | `""` | 自定义 API 端点（未设置时读取 `ANTHROPIC_BASE_URL` 环境变量） |
| `max_retries` | `3` | 每个 feature 验证失败后的最大重试次数 |
| `budget_usd` | `10.0` | 预算上限（美元） |
| `prompt_dir` | `"prompts"` | 自定义 agent 提示词模板目录 |
| `role_models` | `{}` | 按角色覆盖模型（`orchestrator`、`worker`、`validator`） |

如果 `.mission/config.json` 不存在，引擎使用默认值并从环境变量读取凭证。

### 自定义提示词模板

在 `prompt_dir` 目录（默认 `prompts/`）中放置 `<role>.md` 文件，覆盖内置的 agent 系统提示词：

```
your-project/
├── .mission/config.json
└── prompts/
    ├── orchestrator.md
    ├── worker.md
    └── validator.md
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 引擎 | TypeScript, Anthropic SDK, Zod |
| 服务器 | Fastify (REST + WebSocket) |
| 前端 | React 18, TypeScript, TailwindCSS, Vite |
| Monorepo | pnpm workspaces, Turborepo |
| 测试 | Vitest |

## 项目结构

```
mission/
├── packages/
│   ├── shared/     # @mission/shared — Zod schemas 和类型定义
│   ├── engine/     # @mission/engine — 核心编排（agents, state, budget, events）
│   ├── server/     # @mission/server — Fastify REST + WebSocket + CLI 入口
│   └── web/        # @mission/web — React Mission Control 仪表盘
├── turbo.json
└── package.json
```

## 命令

```bash
pnpm install            # 安装依赖
pnpm build              # 构建所有包（Turborepo）
pnpm test               # 运行所有测试
pnpm mission "goal"     # 运行 mission（自动审批，完成后进入 REPL）
pnpm mission            # 启动交互式 REPL
pnpm mission serve      # 启动 Mission Control（localhost:9000）
pnpm mission status     # 查看当前 mission 状态
```

## API 接口

使用 `pnpm mission serve` 启动服务器后访问：

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/mission` | 当前 mission 元数据 |
| GET | `/api/features` | 所有 feature 及状态 |
| GET | `/api/features/:id` | feature 详情（含 handoff 和 validation） |
| GET | `/api/contract` | 验证合约 |
| GET | `/api/budget` | 预算和 token 使用统计 |
| GET | `/api/control/status` | 引擎运行状态 |
| POST | `/api/control/run` | 启动新 mission（`{ goal, auto_approve }`） |
| POST | `/api/control/reset` | 重置 mission 状态 |
| WS | `/ws` | 实时 agent 事件流 |

## `.mission/` 目录

引擎创建并管理此目录作为唯一状态存储：

```
.mission/
├── config.json              # Mission 配置
├── mission.json             # Mission 元数据（id, goal, status）
├── features.json            # feature 列表及状态
├── validation_contract.md   # 验证断言
├── handoffs/                # 每个 feature 的 Worker 交接报告
├── validations/             # 每个 feature 的验证报告
├── logs/                    # Agent 执行日志（JSONL）
└── memory/                  # Mission 历史记录（跨次运行上下文）
```

## 架构

1. **Agent 循环** — `Agent.run()`：流式 Anthropic API 调用，支持工具使用轮次
2. **串行 feature 执行** — feature 逐个运行；每个 Worker 继承完整代码库
3. **文件状态** — `.mission/` 目录是 agent 间唯一的通信通道
4. **验证门控** — Validator 检查每个 feature；失败时重试最多 `max_retries` 次
5. **流式总结** — 完成后，LLM 生成自然语言总结并流式输出到终端

## 开发

```bash
pnpm build                  # 构建所有包
pnpm test                   # 运行所有测试（Vitest）

# 按包开启 watch 模式
pnpm dev:engine             # @mission/engine
pnpm dev:server             # @mission/server
pnpm dev:web                # @mission/web（Vite 开发服务器）
```

## 许可证

Private
