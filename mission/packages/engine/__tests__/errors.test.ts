import { describe, it, expect } from "vitest";
import { MissionError, ErrorCodes, makeError } from "../src/errors.js";

describe("MissionError", () => {
  it("formats display string", () => {
    const err = new MissionError("E003", "Plan failed", "detail here");
    const display = err.toDisplay();
    expect(display).toContain("E003");
    expect(display).toContain("Planning phase failed");
  });

  it("serializes to JSON", () => {
    const err = new MissionError("E003", "Plan failed", "bad");
    const json = JSON.parse(err.toJSON());
    expect(json.error.code).toBe("E003");
    expect(json.error.suggestions).toBeInstanceOf(Array);
  });

  it("formats event data", () => {
    const err = new MissionError("E003", "Plan failed");
    expect(err.toEventData()).toMatch(/^\[ERROR\] /);
  });

  it("provides default suggestions by code", () => {
    const err = new MissionError("E003", "Plan failed");
    expect(err.suggestions.length).toBeGreaterThan(0);
  });
});

describe("makeError", () => {
  it("creates error with code and message", () => {
    const err = makeError("E006", "Timeout", "after 300s");
    expect(err.code).toBe("E006");
  });
});

describe("ErrorCodes", () => {
  it("has all expected codes", () => {
    expect(ErrorCodes.E_PORT_CONFLICT).toBe("E001");
    expect(ErrorCodes.E_NO_FEATURES).toBe("E008");
    expect(ErrorCodes.E_UNKNOWN).toBe("E999");
  });
});
