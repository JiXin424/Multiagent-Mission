import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { saveMissionContext, loadMemoryIndex, listMissionSummaries } from "../src/memory/index.js";
import { mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("Memory", () => {
  let workdir: string;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-memory-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  it("returns null when no memory exists", () => {
    expect(loadMemoryIndex(workdir)).toBeNull();
    expect(listMissionSummaries(workdir)).toEqual([]);
  });

  it("saves and loads mission context", () => {
    saveMissionContext(workdir, "M001_abc", "build calculator", [
      { id: "F001", title: "Core", description: "d", status: "completed" },
    ], {
      F001: { files_changed: ["calc.ts"], issues_discovered: ["needs vitest"] },
    }, {
      F001: { verdict: "pass", pass_rate: 1.0, fix_suggestions: [] },
    });
    const idx = loadMemoryIndex(workdir);
    expect(idx).not.toBeNull();
    expect(idx).toContain("build calculator");
    expect(idx).toContain("M001_abc");
  });

  it("lists mission summaries", () => {
    saveMissionContext(workdir, "M001", "build calc", [
      { id: "F001", title: "A", description: "d", status: "completed" },
    ], {}, { F001: { verdict: "pass", pass_rate: 1.0 } });
    const summaries = listMissionSummaries(workdir);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].mission_id).toBe("M001");
    expect(summaries[0].goal).toBe("build calc");
  });

  it("accumulates multiple missions in index", () => {
    saveMissionContext(workdir, "M001", "first", [
      { id: "F001", title: "A", description: "d", status: "completed" },
    ], {}, { F001: { verdict: "pass", pass_rate: 1.0 } });
    saveMissionContext(workdir, "M002", "second", [
      { id: "F001", title: "B", description: "d", status: "blocked" },
    ], {}, { F001: { verdict: "fail", pass_rate: 0.3 } });
    const idx = loadMemoryIndex(workdir);
    expect(idx).toContain("first");
    expect(idx).toContain("second");
    expect(listMissionSummaries(workdir)).toHaveLength(2);
  });
});
