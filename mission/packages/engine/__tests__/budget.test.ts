import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { BudgetTracker } from "../src/budget.js";
import { mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("BudgetTracker", () => {
  let workdir: string;
  let tracker: BudgetTracker;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-budget-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    tracker = new BudgetTracker(workdir);
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  it("logs agent result", () => {
    tracker.logAgentResult({ role: "worker", featureId: "F001", durationSeconds: 30.5, exitCode: 0, success: true });
    const summary = tracker.getSummary();
    expect(summary.agent_runs).toBe(1);
    expect(summary.total_seconds).toBe(30.5);
  });

  it("accumulates multiple entries", () => {
    tracker.logAgentResult({ role: "worker", featureId: "F001", durationSeconds: 10, exitCode: 0, success: true });
    tracker.logAgentResult({ role: "validator", featureId: "F001", durationSeconds: 5, exitCode: 0, success: true });
    const summary = tracker.getSummary();
    expect(summary.agent_runs).toBe(2);
    expect(summary.total_seconds).toBe(15);
  });

  it("returns empty summary when no data", () => {
    const summary = tracker.getSummary();
    expect(summary.entries).toEqual([]);
    expect(summary.total_seconds).toBe(0);
  });
});
