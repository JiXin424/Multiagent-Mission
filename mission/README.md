# Mission — Multi-Agent Mission Orchestration System

基于 Factory Missions 架构的多智能体协作编排系统。人类决定 **做什么**，系统自动解决 **怎么做**。

## 架构

```
Orchestrator (规划 + 验证合同)
    ↓ 串行派发
Worker (实现) → Validator (对抗性验证) → 下一个 Feature
    ↺ 验证失败 → 重试（max 3次）→ 人工介入
```

**核心原则：** 架构保证纪律，模型提供智能。每个 agent 都是独立的 Claude Code CLI 实例，通过 `.mission/` 目录下的文件进行结构化交接。

## 快速开始

```bash
cd mission
pip3 install pydantic pytest --break-system-packages

# 运行测试
make test

# 规划一个 Mission
python3 main.py plan "构建用户注册和登录 API"

# 审批计划
python3 main.py approve

# 执行
python3 main.py execute

# 或一键运行
python3 main.py run "构建用户注册和登录 API" --auto-approve

# 查看状态
python3 main.py status
```

## 项目结构

```
mission/
├── engine/                    # Python 编排引擎
│   ├── models.py              # Pydantic 数据模型
│   ├── config.py              # 配置加载
│   ├── state_manager.py       # .mission/ 文件读写
│   ├── agent_manager.py       # Claude CLI 实例管理
│   └── mission_engine.py      # 核心调度循环
├── prompts/                   # Prompt 模板（厚 Prompt 层）
│   ├── orchestrator.md
│   ├── worker.md
│   └── validator.md
├── tests/                     # 57 个测试
├── main.py                    # CLI 入口
├── pyproject.toml
└── Makefile
```

## 三角色架构

| 角色 | 职责 | CLI 调用 |
|------|------|---------|
| **Orchestrator** | 规划、需求澄清、验证合同生成 | `--append-system-prompt prompts/orchestrator.md` |
| **Worker** | 功能实现、自验、Git 提交、交接报告 | `--append-system-prompt prompts/worker.md` |
| **Validator** | 对抗性验证、代码审查、断言检查 | `--append-system-prompt prompts/validator.md` |

## .mission/ 目录结构

```
.mission/
├── mission.json              # Mission 元数据
├── requirements.md           # 需求文档
├── features.json             # Feature 列表 + 状态
├── validation_contract.md    # 验证合同（断言集合）
├── handoffs/F001_handoff.json    # Worker 交接报告
├── validations/F001_validation.json  # Validator 验证报告
├── logs/                     # Agent 日志
├── budget.json               # Token/成本追踪
└── config.json               # Mission 配置
```

## 配置

在 `.mission/config.json` 中配置：

```json
{
  "model": "sonnet",
  "max_retries": 3,
  "max_fix_ratio": 0.5,
  "timeout_multiplier": 1.5,
  "workspace_mode": "standalone",
  "budget_usd": 10.0
}
```

## 设计文档

- [完整设计规格](docs/superpowers/specs/2026-05-12-multi-agent-mission-design.md)
- [Phase 1 实现计划](docs/superpowers/plans/2026-05-12-phase1-core-loop.md)
- [视频笔记（灵感来源）](video_outline.md)
