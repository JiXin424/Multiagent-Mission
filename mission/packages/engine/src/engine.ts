import { randomUUID } from "crypto";
import Anthropic from "@anthropic-ai/sdk";
import { StateManager } from "./state.js";
import { BudgetTracker } from "./budget.js";
import { EventBus, getEventBus } from "./events.js";
import { OrchestratorAgent } from "./agents/orchestrator.js";
import { WorkerAgent } from "./agents/worker.js";
import { ValidatorAgent } from "./agents/validator.js";
import { buildSummaryPrompt } from "./agents/prompts.js";
import { loadConfig } from "./config.js";
import { saveMissionContext } from "./memory/index.js";
import { MissionError, ErrorCodes } from "./errors.js";
import type { MissionConfig, FeatureStatus } from "@mission/shared";
import { Verdict } from "@mission/shared";

const Status: Record<string, FeatureStatus> = {
  PENDING: "pending",
  IN_PROGRESS: "in_progress",
  COMPLETED: "completed",
  FAILED: "failed",
  BLOCKED: "blocked",
};

export class MissionEngine {
  readonly state: StateManager;
  readonly config: MissionConfig;
  readonly budget: BudgetTracker;
  private bus: EventBus;

  constructor(private workdir: string, config?: MissionConfig) {
    this.config = config ?? loadConfig(workdir);
    this.state = new StateManager(workdir);
    this.budget = new BudgetTracker(workdir);
    this.bus = getEventBus();
  }

  private emit(role: string, data: string, featureId?: string): void {
    this.bus.emit("agent_stdout", {
      type: "agent_stdout", role, feature_id: featureId ?? null,
      data, timestamp: Date.now() / 1000,
    });
  }

  private pipeAgent(agent: { on: (e: string, fn: (...a: any[]) => void) => void }, role: string, featureId?: string): void {
    agent.on("token", (text: string) => this.emit(role, text, featureId));
    agent.on("tool_use", (t: any) => {
      const detail = this.formatToolCall(t.name, t.input);
      this.emit(role, `[tool] ${detail}`, featureId);
    });
  }

  private formatToolCall(name: string, input: any): string {
    switch (name) {
      case "Bash": return `Bash: ${input.command}`;
      case "Write": return `Write: ${input.file_path}`;
      case "Read": return `Read: ${input.file_path}`;
      case "Edit": return `Edit: ${input.file_path}`;
      default: return name;
    }
  }

  async plan(goal: string): Promise<void> {
    const missionId = `M${randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    this.state.saveMetadata({ id: missionId, goal, created_at: now, status: "planning", approved: false });
    this.emit("orchestrator", "Planning mission...");

    const agent = new OrchestratorAgent(this.workdir, this.config, this.config.prompt_dir);
    this.pipeAgent(agent, "orchestrator");
    const prompt = OrchestratorAgent.buildPrompt(goal, this.workdir);
    const result = await agent.run(prompt);

    this.budget.logAgentResult({
      role: "orchestrator", featureId: null,
      durationSeconds: result.durationMs / 1000, exitCode: 0, success: true,
      inputTokens: result.usage.input_tokens, outputTokens: result.usage.output_tokens,
    });

    const features = this.state.loadFeatures();
    if (!features) {
      this.state.updateMetadataStatus("failed");
      throw new MissionError(ErrorCodes.E_NO_FEATURES, "No features.json produced",
        `Orchestrator ran for ${result.durationMs / 1000}s`);
    }

    this.state.updateMetadataStatus("planned");
    this.emit("orchestrator", `Plan complete: ${features.features.length} features`);
  }

  approve(): void {
    this.state.updateMetadataStatus("approved", true);
    this.budget.logEvent("mission_approved");
  }

  async execute(): Promise<void> {
    const meta = this.state.loadMetadata();
    if (!meta?.approved) {
      throw new MissionError(ErrorCodes.E_APPROVAL_REQUIRED, "Mission not approved");
    }

    this.state.updateMetadataStatus("running");
    this.budget.logEvent("execution_started");

    const fl = this.state.loadFeatures();
    if (!fl) throw new Error("No features to execute");

    this.emit("system", `Executing ${fl.features.length} features...`);

    while (true) {
      const pending = this.state.getPendingFeatures();
      if (pending.length === 0) break;

      const feature = pending[0];
      this.state.updateFeatureStatus(feature.id, Status.IN_PROGRESS);
      this.emit("worker", `[${feature.id}] Worker starting: ${feature.title}`, feature.id);

      const worker = new WorkerAgent(this.workdir, feature, this.config, this.config.prompt_dir);
      this.pipeAgent(worker, "worker", feature.id);
      const workerResult = await worker.run(WorkerAgent.buildPrompt(feature, this.workdir));
      this.budget.logAgentResult({
        role: "worker", featureId: feature.id,
        durationSeconds: workerResult.durationMs / 1000, exitCode: 0, success: true,
        inputTokens: workerResult.usage.input_tokens, outputTokens: workerResult.usage.output_tokens,
      });

      this.emit("validator", `[${feature.id}] Validating...`, feature.id);
      const validator = new ValidatorAgent(this.workdir, feature, this.config, this.config.prompt_dir);
      this.pipeAgent(validator, "validator", feature.id);
      const validatorResult = await validator.run(ValidatorAgent.buildPrompt(feature, this.workdir));
      this.budget.logAgentResult({
        role: "validator", featureId: feature.id,
        durationSeconds: validatorResult.durationMs / 1000, exitCode: 0, success: true,
        inputTokens: validatorResult.usage.input_tokens, outputTokens: validatorResult.usage.output_tokens,
      });

      const validation = this.state.loadValidation(feature.id);
      if (!validation) {
        this.state.updateFeatureStatus(feature.id, Status.FAILED);
        continue;
      }

      if (validation.verdict === Verdict.enum.pass) {
        this.state.updateFeatureStatus(feature.id, Status.COMPLETED);
        this.emit("validator", `[${feature.id}] Passed (${validation.pass_rate})`, feature.id);
      } else if (feature.retry_count < this.config.max_retries) {
        this.state.incrementRetryCount(feature.id);
        this.state.updateFeatureStatus(feature.id, Status.PENDING);
      } else {
        this.state.updateFeatureStatus(feature.id, Status.BLOCKED);
        this.emit("validator", `[${feature.id}] Blocked after max retries`, feature.id);
      }
    }

    this.saveMemory();

    const finalFl = this.state.loadFeatures();
    const allCompleted = finalFl?.features.every(f => f.status === Status.COMPLETED) ?? false;
    const hasBlocked = finalFl?.features.some(f => f.status === Status.BLOCKED) ?? false;

    if (allCompleted) {
      this.state.updateMetadataStatus("completed");
      this.emit("system", "Mission completed!");
    } else if (hasBlocked) {
      this.state.updateMetadataStatus("partial");
      this.emit("system", "Mission partially completed");
    } else {
      this.state.updateMetadataStatus("failed");
      this.emit("system", "Mission failed");
    }
  }

  async run(goal: string, opts?: { autoApprove?: boolean }): Promise<void> {
    await this.plan(goal);
    if (opts?.autoApprove) this.approve();
    await this.execute();
  }

  private saveMemory(): void {
    const meta = this.state.loadMetadata();
    const fl = this.state.loadFeatures();
    if (!meta || !fl) return;

    const features = fl.features.map(f => ({ id: f.id, title: f.title, description: f.description, status: f.status }));
    const handoffs: Record<string, any> = {};
    const validations: Record<string, any> = {};
    for (const f of fl.features) {
      const h = this.state.loadHandoff(f.id);
      if (h) handoffs[f.id] = h;
      const v = this.state.loadValidation(f.id);
      if (v) validations[f.id] = v;
    }
    saveMissionContext(this.workdir, meta.id, meta.goal, features, handoffs, validations);
  }

  async summarize(onToken?: (text: string) => void): Promise<string | null> {
    const meta = this.state.loadMetadata();
    const fl = this.state.loadFeatures();
    if (!meta || !fl) return null;

    const features = fl.features.map(f => ({ id: f.id, title: f.title, description: f.description, status: f.status }));
    const handoffs: Record<string, any> = {};
    const validations: Record<string, any> = {};
    for (const f of fl.features) {
      const h = this.state.loadHandoff(f.id);
      if (h) handoffs[f.id] = h;
      const v = this.state.loadValidation(f.id);
      if (v) validations[f.id] = v;
    }

    const prompt = buildSummaryPrompt(meta.goal, { features, handoffs, validations });
    const client = new Anthropic({
      apiKey: this.config.api_key || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_API_KEY,
      baseURL: this.config.base_url || process.env.ANTHROPIC_BASE_URL,
    });

    try {
      const stream = client.messages.stream({
        model: this.config.model,
        max_tokens: 1024,
        messages: [{ role: "user", content: prompt }],
      });

      stream.on("text", (text: string) => {
        this.emit("summarizer", text);
        onToken?.(text);
      });

      const msg = await stream.finalMessage();

      this.budget.logAgentResult({
        role: "summarizer", featureId: null,
        durationSeconds: 0, exitCode: 0, success: true,
        inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens,
      });

      const text = msg.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map(b => b.text).join("");
      return text || null;
    } catch {
      return null;
    }
  }
}
