import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";

interface BudgetEntry {
  role: string;
  feature_id: string | null;
  duration_seconds: number;
  exit_code: number;
  success: boolean;
  input_tokens?: number;
  output_tokens?: number;
}

export class BudgetTracker {
  private logDir: string;
  private budgetPath: string;

  constructor(workdir: string) {
    this.logDir = join(workdir, ".mission", "logs");
    this.budgetPath = join(workdir, ".mission", "budget.json");
    mkdirSync(this.logDir, { recursive: true });
  }

  logAgentResult(opts: {
    role: string; featureId: string | null; durationSeconds: number;
    exitCode: number; success: boolean; detail?: string;
    inputTokens?: number; outputTokens?: number;
  }): void {
    const now = new Date().toISOString();
    appendFileSync(join(this.logDir, `${opts.role}.jsonl`), JSON.stringify({
      timestamp: now, event: "agent_complete", role: opts.role,
      feature_id: opts.featureId, duration_seconds: opts.durationSeconds,
      input_tokens: opts.inputTokens ?? 0, output_tokens: opts.outputTokens ?? 0,
      success: opts.success, detail: opts.detail ?? null,
    }) + "\n", "utf-8");
    this.updateBudget({
      role: opts.role, feature_id: opts.featureId,
      duration_seconds: opts.durationSeconds, exit_code: opts.exitCode, success: opts.success,
      input_tokens: opts.inputTokens, output_tokens: opts.outputTokens,
    });
  }

  logEvent(event: string, detail?: string): void {
    appendFileSync(join(this.logDir, "engine.jsonl"), JSON.stringify({
      timestamp: new Date().toISOString(), event, role: "engine",
      feature_id: null, duration_seconds: null, success: null, detail: detail ?? null,
    }) + "\n", "utf-8");
  }

  getSummary(): { entries: BudgetEntry[]; total_seconds: number; agent_runs: number; total_input_tokens: number; total_output_tokens: number } {
    const data = this.readBudget();
    const total = data.reduce((sum, e) => sum + e.duration_seconds, 0);
    const totalInput = data.reduce((sum, e) => sum + (e.input_tokens ?? 0), 0);
    const totalOutput = data.reduce((sum, e) => sum + (e.output_tokens ?? 0), 0);
    return { entries: data, total_seconds: total, agent_runs: data.length, total_input_tokens: totalInput, total_output_tokens: totalOutput };
  }

  private updateBudget(entry: BudgetEntry): void {
    const data = this.readBudget();
    data.push(entry);
    mkdirSync(dirname(this.budgetPath), { recursive: true });
    writeFileSync(this.budgetPath, JSON.stringify(data, null, 2), "utf-8");
  }

  private readBudget(): BudgetEntry[] {
    try { return JSON.parse(readFileSync(this.budgetPath, "utf-8")); } catch { return []; }
  }
}
