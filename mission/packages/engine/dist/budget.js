import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
export class BudgetTracker {
    logDir;
    budgetPath;
    constructor(workdir) {
        this.logDir = join(workdir, ".mission", "logs");
        this.budgetPath = join(workdir, ".mission", "budget.json");
        mkdirSync(this.logDir, { recursive: true });
    }
    logAgentResult(opts) {
        const now = new Date().toISOString();
        appendFileSync(join(this.logDir, `${opts.role}.jsonl`), JSON.stringify({
            timestamp: now, event: "agent_complete", role: opts.role,
            feature_id: opts.featureId, duration_seconds: opts.durationSeconds,
            success: opts.success, detail: opts.detail ?? null,
        }) + "\n", "utf-8");
        this.updateBudget({
            role: opts.role, feature_id: opts.featureId,
            duration_seconds: opts.durationSeconds, exit_code: opts.exitCode, success: opts.success,
        });
    }
    logEvent(event, detail) {
        appendFileSync(join(this.logDir, "engine.jsonl"), JSON.stringify({
            timestamp: new Date().toISOString(), event, role: "engine",
            feature_id: null, duration_seconds: null, success: null, detail: detail ?? null,
        }) + "\n", "utf-8");
    }
    getSummary() {
        const data = this.readBudget();
        const total = data.reduce((sum, e) => sum + e.duration_seconds, 0);
        return { entries: data, total_seconds: total, agent_runs: data.length };
    }
    updateBudget(entry) {
        const data = this.readBudget();
        data.push(entry);
        mkdirSync(dirname(this.budgetPath), { recursive: true });
        writeFileSync(this.budgetPath, JSON.stringify(data, null, 2), "utf-8");
    }
    readBudget() {
        try {
            return JSON.parse(readFileSync(this.budgetPath, "utf-8"));
        }
        catch {
            return [];
        }
    }
}
//# sourceMappingURL=budget.js.map