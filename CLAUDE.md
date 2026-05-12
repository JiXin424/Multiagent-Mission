# CLAUDE.md — Mission 项目上下文

## 项目概述

Mission 是一个多智能体协作编排系统，基于 Factory Missions 架构（灵感来自 Luke Alvoeiro 的演讲）。

## 技术栈

- Python 3.12 + Pydantic v2
- Claude Code CLI (`claude -p`) 作为 agent 基座
- pytest 测试框架

## 目录结构要点

- `mission/engine/` — 编排引擎核心代码
- `mission/prompts/` — 三角色 prompt 模板（orchestrator/worker/validator）
- `mission/tests/` — 57 个测试（models, config, state_manager, agent_manager, mission_engine, integration, e2e）
- `mission/main.py` — CLI 入口点
- `docs/superpowers/specs/` — 设计规格文档
- `docs/superpowers/plans/` — 实现计划

## 运行命令

```bash
cd mission && python3 -m pytest tests/ -v    # 运行全部测试
cd mission && python3 main.py --help          # CLI 帮助
```

注意：使用 `python3` 而非 `python`。

## 核心架构决策

1. **CLI-Orchestrator 模式**：每个 agent 是一个 Claude Code CLI 实例
2. **厚 Prompt 层，薄确定性层**：编排逻辑在 prompt 模板中，不在 Python 状态机中
3. **串行执行**：Feature 一个接一个执行，Worker 继承上一个的完整代码库
4. **文件系统共享状态**：`.mission/` 目录是 agent 间唯一的通信介质
5. **验证先于实现**：Validation Contract 在任何代码之前写好

## 关键模块

| 模块 | 职责 |
|------|------|
| `engine/models.py` | Pydantic 数据模型：Feature, HandoffReport, ValidationReport, MissionConfig |
| `engine/config.py` | 从 `.mission/config.json` 加载配置，带默认值 |
| `engine/state_manager.py` | 读写 `.mission/` 下所有文件，原子写入 |
| `engine/agent_manager.py` | 构建 prompt、启动 CLI 进程、超时保护 |
| `engine/mission_engine.py` | 核心循环：plan → approve → execute（串行 worker+validator） |

## 测试约定

- 每个 engine 模块有对应的 `test_*.py`
- Agent 调用通过 `unittest.mock.patch` 模拟，不依赖真实 CLI
- 使用 `mission_dir` fixture（`conftest.py`）创建临时 `.mission/` 目录

## 当前状态

Phase 1（核心循环）已完成，57 tests passing。
Phase 2（验证体系优化）待开始。
