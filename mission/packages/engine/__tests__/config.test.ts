import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadConfig } from "../src/config.js";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("loadConfig", () => {
  let workdir: string;

  beforeEach(() => {
    workdir = join(tmpdir(), `mission-test-config-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    mkdirSync(join(workdir, ".mission"), { recursive: true });
  });

  afterEach(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("returns defaults when no config file", () => {
    const config = loadConfig(workdir);
    expect(config.model).toBe("glm-5-turbo");
    expect(config.max_retries).toBe(3);
    expect(config.budget_usd).toBe(10.0);
  });

  it("loads from JSON file", () => {
    writeFileSync(
      join(workdir, ".mission", "config.json"),
      JSON.stringify({ model: "opus", max_retries: 5, budget_usd: 25.0 }),
    );
    const config = loadConfig(workdir);
    expect(config.model).toBe("opus");
    expect(config.max_retries).toBe(5);
    expect(config.budget_usd).toBe(25.0);
  });

  it("merges partial config", () => {
    writeFileSync(
      join(workdir, ".mission", "config.json"),
      JSON.stringify({ model: "haiku" }),
    );
    const config = loadConfig(workdir);
    expect(config.model).toBe("haiku");
    expect(config.max_retries).toBe(3);
  });

  it("throws on invalid JSON", () => {
    writeFileSync(join(workdir, ".mission", "config.json"), "not json{{{");
    expect(() => loadConfig(workdir)).toThrow(/Invalid config JSON/);
  });
});
