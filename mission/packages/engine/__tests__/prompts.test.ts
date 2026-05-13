import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadPromptTemplate } from "../src/prompts.js";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("loadPromptTemplate", () => {
  let workdir: string;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-prompts-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    mkdirSync(join(workdir, "prompts"), { recursive: true });
  });

  afterEach(() => { rmSync(workdir, { recursive: true, force: true }); });

  it("loads prompt from workdir/prompts/", () => {
    writeFileSync(join(workdir, "prompts", "worker.md"), "# Worker Prompt\nYou are a worker.");
    const result = loadPromptTemplate(workdir, "worker", "prompts");
    expect(result).toContain("Worker Prompt");
  });

  it("falls back to default when file missing", () => {
    const result = loadPromptTemplate(workdir, "worker", "prompts");
    expect(result).toContain("Worker Agent");
  });
});
