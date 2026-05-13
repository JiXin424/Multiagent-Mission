import { describe, it, expect } from "vitest";
import {
  FeatureSchema, FeatureListSchema,
  ValidationReportSchema, Verdict,
  MissionConfigSchema, MissionMetadataSchema,
  AgentEventSchema,
} from "../src/types.js";

describe("Feature", () => {
  it("accepts valid feature with defaults", () => {
    const f = FeatureSchema.parse({
      id: "F001", title: "Auth API", description: "Build login", order: 1,
    });
    expect(f.status).toBe("pending");
    expect(f.depends_on).toEqual([]);
    expect(f.retry_count).toBe(0);
    expect(f.estimated_time_minutes).toBe(60);
  });

  it("round-trips through JSON serialization", () => {
    const raw = { id: "F001", title: "T", description: "D", order: 1, assertion_ids: ["A001-1"] };
    const json = JSON.stringify(FeatureSchema.parse(raw));
    const back = FeatureSchema.parse(JSON.parse(json));
    expect(back).toEqual(FeatureSchema.parse(raw));
  });

  it("rejects missing required fields", () => {
    expect(() => FeatureSchema.parse({ id: "F001" })).toThrow();
  });
});

describe("FeatureList", () => {
  it("wraps features with mission_id", () => {
    const fl = FeatureListSchema.parse({
      mission_id: "M001",
      features: [{ id: "F001", title: "T", description: "D", order: 1 }],
    });
    expect(fl.features).toHaveLength(1);
  });
});

describe("ValidationReport", () => {
  it("accepts valid report", () => {
    const v = ValidationReportSchema.parse({
      feature_id: "F001",
      validator_id: "v1",
      timestamp: "2026-05-13T12:00:00Z",
      verdict: Verdict.enum.pass,
      assertion_results: [{ id: "A1", description: "test", status: "pass" }],
      pass_rate: 1.0,
      overall_assessment: "Good",
    });
    expect(v.verdict).toBe("pass");
  });
});

describe("MissionConfig", () => {
  it("provides defaults when empty", () => {
    const c = MissionConfigSchema.parse({});
    expect(c.model).toBe("glm-5-turbo");
    expect(c.max_retries).toBe(3);
    expect(c.budget_usd).toBe(10.0);
  });

  it("merges partial config with defaults", () => {
    const c = MissionConfigSchema.parse({ model: "haiku" });
    expect(c.model).toBe("haiku");
    expect(c.max_retries).toBe(3);
  });

  it("rejects negative max_retries", () => {
    expect(() => MissionConfigSchema.parse({ max_retries: -1 })).toThrow();
  });
});

describe("MissionMetadata", () => {
  it("round-trips", () => {
    const m = MissionMetadataSchema.parse({
      id: "M001", goal: "Build X", created_at: "2026-05-13T12:00:00Z",
    });
    expect(m.status).toBe("created");
    expect(m.approved).toBe(false);
  });
});

describe("AgentEvent", () => {
  it("has required fields", () => {
    const e = AgentEventSchema.parse({
      type: "agent_stdout", role: "worker", data: "hello",
    });
    expect(e.feature_id).toBeNull();
    expect(e.timestamp).toBeGreaterThan(0);
  });
});
