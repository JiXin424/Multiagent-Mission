import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { StateManager } from "../src/state.js";
import { mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import type { MissionMetadata, HandoffReport, ValidationReport } from "@mission/shared";
import { HandoffStatus, Verdict } from "@mission/shared";

describe("StateManager", () => {
  let workdir: string;
  let sm: StateManager;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-state-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    sm = new StateManager(workdir);
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  it("creates .mission directories on init", () => {
    expect(sm.missionDir).toContain(".mission");
  });

  it("saves and loads metadata", () => {
    sm.saveMetadata({ id: "M001", goal: "Build API", created_at: "2026-05-13T12:00:00Z" });
    const loaded = sm.loadMetadata();
    expect(loaded).not.toBeNull();
    expect(loaded!.id).toBe("M001");
    expect(loaded!.status).toBe("created");
  });

  it("updates metadata status", () => {
    sm.saveMetadata({ id: "M001", goal: "G", created_at: "2026-05-13T12:00:00Z" });
    sm.updateMetadataStatus("running", true);
    const loaded = sm.loadMetadata();
    expect(loaded!.status).toBe("running");
    expect(loaded!.approved).toBe(true);
  });

  it("saves and loads features", () => {
    sm.saveFeatures({
      mission_id: "M001",
      features: [{ id: "F001", title: "Auth", description: "Build auth", order: 1, depends_on: [], assertion_ids: ["A1"] }],
    });
    const fl = sm.loadFeatures();
    expect(fl).not.toBeNull();
    expect(fl!.features).toHaveLength(1);
    expect(fl!.features[0].id).toBe("F001");
  });

  it("updates feature status", () => {
    sm.saveFeatures({
      mission_id: "M001",
      features: [{ id: "F001", title: "T", description: "D", order: 1 }],
    });
    sm.updateFeatureStatus("F001", "in_progress" as any);
    const fl = sm.loadFeatures();
    expect(fl!.features[0].status).toBe("in_progress");
  });

  it("gets pending features sorted by order", () => {
    sm.saveFeatures({
      mission_id: "M001",
      features: [
        { id: "F002", title: "B", description: "D", order: 2, status: "pending" },
        { id: "F001", title: "A", description: "D", order: 1, status: "pending" },
        { id: "F003", title: "C", description: "D", order: 3, status: "completed" },
      ],
    });
    const pending = sm.getPendingFeatures();
    expect(pending).toHaveLength(2);
    expect(pending[0].id).toBe("F001");
  });

  it("increments retry count", () => {
    sm.saveFeatures({
      mission_id: "M001",
      features: [{ id: "F001", title: "T", description: "D", order: 1 }],
    });
    sm.incrementRetryCount("F001");
    const fl = sm.loadFeatures();
    expect(fl!.features[0].retry_count).toBe(1);
  });

  it("saves and loads handoff", () => {
    const handoff: HandoffReport = {
      feature_id: "F001", worker_id: "w1", timestamp: "2026-05-13T12:00:00Z",
      status: HandoffStatus.enum.completed, implemented: ["code"],
      commands_run: [{ cmd: "npm test", exit_code: 0 }],
      procedures_followed: true, files_changed: ["src/index.ts"],
    };
    sm.saveHandoff(handoff);
    const loaded = sm.loadHandoff("F001");
    expect(loaded).not.toBeNull();
    expect(loaded!.worker_id).toBe("w1");
  });

  it("saves and loads validation", () => {
    const validation: ValidationReport = {
      feature_id: "F001", validator_id: "v1", timestamp: "2026-05-13T12:00:00Z",
      verdict: Verdict.enum.pass, pass_rate: 1.0,
      assertion_results: [{ id: "A1", description: "test", status: "pass" }],
      overall_assessment: "Good",
    };
    sm.saveValidation(validation);
    const loaded = sm.loadValidation("F001");
    expect(loaded).not.toBeNull();
    expect(loaded!.verdict).toBe("pass");
  });

  it("returns null for missing files", () => {
    expect(sm.loadMetadata()).toBeNull();
    expect(sm.loadFeatures()).toBeNull();
    expect(sm.loadHandoff("F999")).toBeNull();
    expect(sm.loadValidation("F999")).toBeNull();
  });
});
