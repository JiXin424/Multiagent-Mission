import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { resetEventBus } from "../src/events.js";

vi.mock("../src/agents/orchestrator.js", () => ({
  OrchestratorAgent: Object.assign(
    vi.fn().mockImplementation(() => ({
      run: vi.fn().mockResolvedValue({ text: "done", usage: { input_tokens: 10, output_tokens: 5 }, durationMs: 1000, toolResults: [] }),
      on: vi.fn(),
    })),
    { buildPrompt: vi.fn().mockReturnValue("mock orchestrator prompt") },
  ),
}));
vi.mock("../src/agents/worker.js", () => ({
  WorkerAgent: Object.assign(
    vi.fn().mockImplementation(() => ({
      run: vi.fn().mockResolvedValue({ text: "done", usage: { input_tokens: 20, output_tokens: 10 }, durationMs: 2000, toolResults: [] }),
      on: vi.fn(),
    })),
    { buildPrompt: vi.fn().mockReturnValue("mock worker prompt") },
  ),
}));
vi.mock("../src/agents/validator.js", () => ({
  ValidatorAgent: Object.assign(
    vi.fn().mockImplementation(() => ({
      run: vi.fn().mockResolvedValue({ text: "done", usage: { input_tokens: 15, output_tokens: 8 }, durationMs: 1500, toolResults: [] }),
      on: vi.fn(),
    })),
    { buildPrompt: vi.fn().mockReturnValue("mock validator prompt") },
  ),
}));

describe("MissionEngine", () => {
  let workdir: string;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-engine-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    mkdirSync(join(workdir, ".mission"), { recursive: true });
    resetEventBus();
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  it("creates engine with default config", async () => {
    const { MissionEngine } = await import("../src/engine.js");
    const engine = new MissionEngine(workdir);
    expect(engine).toBeDefined();
    expect(engine.config.model).toBe("glm-5-turbo");
  });

  it("plan creates metadata and writes features", async () => {
    const { MissionEngine } = await import("../src/engine.js");
    const engine = new MissionEngine(workdir);

    // Pre-create features.json so plan() sees features after orchestrator runs
    const featuresPath = join(workdir, ".mission", "features.json");
    writeFileSync(featuresPath, JSON.stringify({
      mission_id: "M001",
      features: [{ id: "F001", title: "Test", description: "desc", order: 1, status: "pending" }],
    }));

    await engine.plan("build calculator");
    const meta = engine.state.loadMetadata();
    expect(meta).not.toBeNull();
    expect(meta!.status).toBe("planned");
    expect(meta!.goal).toBe("build calculator");
  });

  it("approve sets approved flag", async () => {
    const { MissionEngine } = await import("../src/engine.js");
    const engine = new MissionEngine(workdir);

    writeFileSync(join(workdir, ".mission", "features.json"), JSON.stringify({
      mission_id: "M001",
      features: [{ id: "F001", title: "Test", description: "desc", order: 1 }],
    }));

    await engine.plan("test goal");
    engine.approve();
    const meta = engine.state.loadMetadata();
    expect(meta!.approved).toBe(true);
    expect(meta!.status).toBe("approved");
  });

  it("execute throws when not approved", async () => {
    const { MissionEngine } = await import("../src/engine.js");
    const engine = new MissionEngine(workdir);
    await expect(engine.execute()).rejects.toThrow("not approved");
  });

  it("plan throws when no features produced", async () => {
    const { MissionEngine } = await import("../src/engine.js");
    const engine = new MissionEngine(workdir);
    await expect(engine.plan("impossible goal")).rejects.toThrow("No features.json produced");
  });
});
