import { describe, it, expect } from "vitest";
import { buildOrchestratorPrompt, buildWorkerPrompt, buildValidatorPrompt } from "../src/agents/prompts.js";

describe("buildOrchestratorPrompt", () => {
  it("includes goal and file paths", () => {
    const prompt = buildOrchestratorPrompt("build a calculator", "/tmp/work");
    expect(prompt).toContain("build a calculator");
    expect(prompt).toContain("requirements.md");
    expect(prompt).toContain("features.json");
    expect(prompt).toContain("validation_contract.md");
  });

  it("includes memory when provided", () => {
    const prompt = buildOrchestratorPrompt("goal", "/tmp/work", "# Memory\n- M001: test");
    expect(prompt).toContain("Memory");
    expect(prompt).toContain("M001");
  });

  it("works without memory", () => {
    const prompt = buildOrchestratorPrompt("goal", "/tmp/work");
    expect(prompt).not.toContain("Memory");
  });
});

describe("buildWorkerPrompt", () => {
  it("includes feature id and title", () => {
    const prompt = buildWorkerPrompt(
      { id: "F001", title: "Auth", description: "Build auth" },
      "/tmp/work",
    );
    expect(prompt).toContain("F001");
    expect(prompt).toContain("Auth");
    expect(prompt).toContain("Build auth");
  });

  it("includes handoff path", () => {
    const prompt = buildWorkerPrompt(
      { id: "F002", title: "Test", description: "desc" },
      "/tmp/work",
    );
    expect(prompt).toContain("F002_handoff.json");
  });
});

describe("buildValidatorPrompt", () => {
  it("includes feature id and validation path", () => {
    const prompt = buildValidatorPrompt(
      { id: "F001", title: "Auth", description: "Build auth" },
      "/tmp/work",
    );
    expect(prompt).toContain("F001");
    expect(prompt).toContain("Validation");
    expect(prompt).toContain("F001_validation.json");
  });
});
