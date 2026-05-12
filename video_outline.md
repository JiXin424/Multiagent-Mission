# 真正能够落地交付的多智能体架构 — 完整大纲

> **演讲者**: Luke Alvoeiro（Factory 公司）  
> **来源**: Bilibili BV1B15j62Eg1 | 原视频 YouTube: `ow1we5PzK-o`  
> **时长**: ~18 分钟 | 分析模型: qwen3.6-plus

---

## 一、开场与背景 (00:00 - 01:49)

### 1.1 演讲者介绍
- **Luke Alvoeiro**, Factory 公司, 负责核心 Agent Harness 开发
- 开发者工具背景, 约 2.5 年前在 **Block**（原 Square）启动项目
- 该项目演变为 **Goose** — 领先的开源代码智能体, 已捐赠给 AI Agentic AI Foundation
- Factory 使命: 将自主性（autonomy）引入整个软件开发生命周期

### 1.2 核心论点：瓶颈不再是智力 (The bottleneck is no longer intelligence)
- **关键洞察**: 软件工程的瓶颈已从模型智力 → **人类注意力 (human attention)**
- 顶尖工程师一次只能专注几项任务, 50 个 backlog 每天只能推进少数几个
- 现代模型已足够聪明构建全部 50 个需求, 但缺乏人类监督的带宽
- **愿景**: 人类决定 **what**（做什么）, 系统自动解决 **how**（怎么做）
- Agent 可连续工作数小时甚至数天, 人类只需回来验收

---

## 二、五大前沿多智能体策略 (01:50 - 04:03)

### 2.1 Delegation（委托）
- 最基础的多智能体模式
- 父 Agent 为子任务派生子 Agent（如 "去搞清楚数据库模式"）
- 子 Agent 执行后返回结果, 最常见于现有编程工具

### 2.2 Creator-Verifier（创建者-验证者）
- 一个 Agent 构建, **另一个不同 Agent** 检查
- **核心价值**: 关注点分离 (Separation of concerns), 消除沉没成本偏见 (sunk-cost bias)
- 拥有全新上下文 (fresh context) 的验证 Agent 更容易发现问题
- 类比人类代码审查 (code review)

### 2.3 Direct Communication（直接通信）
- Agent 间点对点通信, 无需中央协调器（类似互发私信）
- **痛点**: 极难做对 — 对话间状态碎片化, 缺乏单一事实来源 (no single source of truth)

### 2.4 Negotiation（协商）
- 两个 Agent 围绕共享资源（shared resources）协调
- 适用场景: 多个 Agent 想用同一 API / 修改代码库同一部分
- **关键洞察**: 协商不必是对抗性的, 最佳用例是存在净正和交易 (net positive sum trading) 或双赢局面

### 2.5 Broadcast（广播）
- 一个 Agent 向多个对象发送状态更新和共享上下文
- 不炫目但**对保持长周期任务一致性 (coherence) 至关重要**
- 用于同步共享约束条件和新上下文

---

## 三、Missions 工作流系统 (04:04 - 04:35)

### 3.1 定义
> "A mission is not a single agent session. It's an **ecosystem of agents** coordinating through structured handoffs and shared state."

### 3.2 四步流程
1. **Describe a software goal** — 描述软件目标
2. **Scope it through conversation** — 通过对话划定范围
3. **Approve the plan** — 批准计划
4. **Missions handles execution** — 系统接管执行（持续数小时/天）

### 3.3 融合的四大策略
Delegation + Creator-Verifier + Broadcast + Negotiation 整合进单一工作流

---

## 四、三角色架构 (04:36 - 06:09)

### 4.1 THE ORCHESTRATOR（协调器）
- 规划功能 (features)、里程碑 (milestones)、验证合同 (validation contract)
- 充当人类的**思想共鸣板 (sounding board)**
- 提出战略性问题, 澄清需求模糊点

### 4.2 CHILD Workers（工作者）
- 处理分配到的具体功能
- 拥有**干净的上下文** (clean context), 无历史包袱或注意力衰减
- 流程: 读取规范 → 实现功能 → Git 提交 → 移交
- 确保下一个 Worker 继承干净的初始状态和可运行的代码库

### 4.3 CHILD Validators（验证器）
- 进行**对抗性验证** (Adversarial verification)
- 从未看过代码, 从零开始验证
- 不仅做 lint/typecheck/tests/code review
- 核心是 **validate behavior**（验证行为）: "系统能端到端运行吗？"
- 防止任务长时间运行产生目标漂移 (drifting)

---

## 五、验证合同与验证循环 (06:09 - 08:00)

### 5.1 验证合同 (Validation Contract)
> "The validation contract defines what 'done' means before any code is written."

- 在编写代码**之前**由 Orchestrator 编写
- 包含**数百条断言** (assertions), 独立于实现定义正确性
- 每个功能分配一个或多个必须满足的断言

### 5.2 双重验证机制

#### Scrutiny Validator（审查验证器）
- 较传统: 运行测试套件、typechecking、linting
- 为每个功能生成专门的代码审查 Agent

#### User-Testing Validator（用户测试验证器）
- 像 QA 工程师: 启动应用、操作导航、填表单、检查渲染、点击按钮
- 通过 computer-use 确保功能整体正常工作
- 耗时较长（与实时应用交互）

### 5.3 核心哲学
> "Tests written after implementation don't catch bugs. They confirm decisions."

> "Validation is adversarial by design."

---

## 六、结构化交接 — 如何跑 16 天任务 (08:00 - 10:00)

### 6.1 交接报告机制
每个 Worker 完成任务时必须填写:
- What was implemented（已实现的内容）
- What was left undone（未完成的内容）
- Commands run + exit codes（运行的命令及退出码）
- Issues discovered（发现的问题）
- Whether procedures were followed（是否遵循流程）

> "Not by hoping that agents remember what happened but by **forcing them to write it down**."

### 6.2 系统自愈 (Self-healing)
- 错误在里程碑边界被捕获
- 任务能自动调整方向回到正轨
- **最长记录**: 16 天（超过一个完整 Sprint）, 目标 30 天

---

## 七、为什么串行优于并行 (10:00 - 11:00)

### 7.1 并行的陷阱
- 直觉: 10 个 Agent 并行 = 10x 吞吐量 — 但在软件开发中行不通
- Agent 间产生冲突、互相覆盖修改、架构决策不一致
- 协调开销 (coordination overhead) 抵消速度增益
- 每次冲突都在消耗 Token

### 7.2 串行的优势
> "Slower on paper. But for multi-day runs, **correctness compounds**."

- 功能一次执行一个
- 每个 Worker 通过 Git 继承上一个 Worker 的完整代码库
- 错误率大幅下降, 正确性产生复合效应

### 7.3 有限的并行
并行仅保留给**只读操作**: 代码库探索、API 研究、文档阅读、验证审查

---

## 八、任务控制中心 (Mission Control) (11:00 - 12:00)

- 标准聊天界面不适用于持续多日的场景
- 专门的**上帝视角 (bird's eye view)** 视图
- 可查看: 当前活跃 Worker 操作、交接摘要、验证发现、项目进度、预算消耗
- 支持异步运行 — 用户可关掉笔记本, 第二天再回来检查

---

## 九、每个角色使用合适的模型 (12:00 - 14:00)

### 9.1 角色-模型匹配

| 角色 | 模型需求 | 特点 |
|------|---------|------|
| **Planning** | 慢速、仔细的推理 (Slow, careful reasoning) | 提出战略性问题、约束分析 |
| **Implementation** | 快速代码流畅度和创造力 (Code fluency & creativity) | 快速生成、使用工具 |
| **Validation** | 严格指令遵循 (Strict instruction following) | 使用不同供应商避免训练数据偏差 |

### 9.2 "Droid Whispering" （机器人低语）
- 在脑中建立模型, 理解不同 LLM 如何交互、在哪里失败
- 慎重选择哪个模型坐哪个位置

### 9.3 模型无关架构 (Model-agnostic architecture)
> "You're only as strong as your weakest link. If locked into one model family, you're constrained by that family's weakest capability."

- 不绑定单一模型供应商 → 复合优势 (compounding advantage)
- 可补偿性能未达前沿水平的模型, 甚至使用开放权重模型 (open-weight models)

---

## 十、真实案例分析 — 构建 Slack 克隆 (14:00 - 15:30)

### 10.1 总体指标
| 指标 | 数值 |
|------|------|
| 总运行时间 | 16.5 小时 |
| Agent 总运行次数 | 185 次 |
| 总 Token | 778.5M |
| 生成代码行数 | 38.8k 行 |
| 测试占比 | 52.5% (20.4k 行) |
| 测试覆盖率 | 90% |

### 10.2 时间分配
| 阶段 | 时长 | 占比 |
|------|------|------|
| Orchestration | 0.39 h | 2.3% |
| Implementation | 9.98 h | 60.5% |
| Validation | 6.14 h | 37.2% |

### 10.3 Token 分配
| 类型 | Token 量 | 占比 |
|------|---------|------|
| Input | 30.3M | 3.9% |
| Cache read | 744.9M | 95.7% |
| Output | 3.4M | 0.4% |

> 大量使用 prompt caching 抵消长时间运行成本

### 10.4 关键发现
- 验证第一次**从未**成功过 — 任务几乎总是需要创建后续功能 (follow-up features)
- 最终 50% 是测试代码, 覆盖率 90%
- 系统实现了质量保证闭环 (QA loop)

---

## 十一、设计原则：不被淘汰 (15:30 - 16:30)

### 11.1 核心理念
> "When a better model drops, the system just gets smarter. **No code changes needed**."

### 11.2 架构分层
- **Prompt 层**（厚）: 几乎所有编排逻辑存在于 Prompts 和 Skills 中, 而非硬编码状态机
- **确定性层**（薄, Thin Deterministic Layer）: 仅处理簿记 (bookkeeping)、触发验证、阻塞进度
- 分工: **Missions 确保纪律性, 模型提供智能**

> "Designed to not be made obsolete."

---

## 十二、解锁的能力与影响 (16:30 - 18:00)

### 12.1 效率提升
- 5 名工程师团队: 并发工作流从 **10 → 30** (3x)
- 工程师聚焦于架构、产品决策和真正困难的问题

### 12.2 代码库健康
- 代码库最终比开始时**更干净**
- 包含: E2E 测试、单元测试、Skills、setup.yaml 等

### 12.3 应用场景
原型设计 / 大型功能 / 内部工具 / 重构 / 迁移 / Agent 准备度 / ML 搜索研究 / 代码库现代化

### 12.4 Missions = 四种策略的组合 (Connective Tissue)

```
Delegation    ── Orchestrator 生成 Workers 和 Research agents
Creator-Verifier ── 实施与验证永远是分离的 Agent, 独立上下文
Broadcast     ── 验证合同和共享状态被每个 Agent 引用
Negotiation   ── Orchestrator 审查交接, 决定接受或重新划定范围
     +
结构化交接 + 验证分离 + 角色模型匹配 + 随模型迭代优化的架构
```

---

## 十三、关键金句汇总

1. "The bottleneck is no longer intelligence. It's now limited by **human attention**."
2. "What if the human decides **what** to build, and the system figures out **how**?"
3. "A mission is an **ecosystem of agents** coordinating through structured handoffs and shared state."
4. "The validation contract defines what 'done' means **before any code is written**."
5. "Tests written after implementation don't catch bugs. They **confirm decisions**."
6. "Validation is **adversarial by design**."
7. "Not by hoping agents remember — by **forcing them to write it down**."
8. "Slower on paper. But for multi-day runs, **correctness compounds**."
9. "No single model is best at planning, implementation, and validation."
10. "You're only as strong as your weakest link — model-agnostic architecture = **compounding advantage**."
11. "When a better model drops, the system just gets smarter. **No code changes needed**."
12. "Missions ensure **discipline**. The models provide **intelligence**."

---

## 十四、架构全景图

```
┌────────────────────────────────────────────────────────────┐
│                    MISSION CONTROL                          │
│              (上帝视角: 进度、预算、Worker 状态)              │
└────────────────────────────────────────────────────────────┘
                             │
                    ┌────────┴────────┐
                    │  ORCHESTRATOR   │
                    │  规划 + 验证合同  │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
     ┌────────┴────────┐    │    ┌────────┴────────┐
     │  CHILD WORKERS  │    │    │ CHILD VALIDATORS│
     │  (串行执行)      │    │    │ (对抗性验证)     │
     │  - 干净上下文    │    │    │ - Scrutiny      │
     │  - 实现 + 提交   │    │    │ - User-Testing  │
     │  - 结构化交接     │    │    │ - 从未见过代码   │
     └─────────────────┘    │    └─────────────────┘
                             │
                    ┌────────┴────────┐
                    │  SHARED STATE   │
                    │  features.json  │
                    │  handoffs.jsonl │
                    │  validation.md  │
                    │  Agent Skills   │
                    └─────────────────┘
```

---

> **总结**: Factory 的 Missions 系统通过**三角色架构 + 验证合同 + 结构化交接 + 串行执行 + 模型无关设计**, 实现了能稳定运行数周的多智能体系统。核心哲学是: 让 Architecture 保证纪律, 让 Model 提供智能, 系统随模型进化而自动进化。
