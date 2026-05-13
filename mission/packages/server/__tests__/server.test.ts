import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { buildApp } from "../src/app.js";
import { mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { resetEventBus } from "@mission/engine";

describe("Server API", () => {
  let app: any;
  let workdir: string;

  beforeEach(async () => {
    workdir = join(tmpdir(), `mission-test-server-${Date.now()}`);
    mkdirSync(workdir, { recursive: true });
    mkdirSync(join(workdir, ".mission"), { recursive: true });
    resetEventBus();
    app = await buildApp(workdir);
  });

  afterEach(() => {
    rmSync(workdir, { recursive: true, force: true });
  });

  it("GET /api/mission returns 404 when no mission", async () => {
    const res = await app.inject({ method: "GET", url: "/api/mission" });
    expect(res.statusCode).toBe(404);
  });

  it("GET /api/features returns 404 when no features", async () => {
    const res = await app.inject({ method: "GET", url: "/api/features" });
    expect(res.statusCode).toBe(404);
  });

  it("GET /api/control/status returns running=false", async () => {
    const res = await app.inject({ method: "GET", url: "/api/control/status" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.running).toBe(false);
  });

  it("GET /api/budget returns empty summary", async () => {
    const res = await app.inject({ method: "GET", url: "/api/budget" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.agent_runs).toBe(0);
  });

  it("GET /api/contract returns 404 when no contract", async () => {
    const res = await app.inject({ method: "GET", url: "/api/contract" });
    expect(res.statusCode).toBe(404);
  });

  it("GET /api/features/:id returns 404 for unknown feature", async () => {
    const res = await app.inject({ method: "GET", url: "/api/features/F999" });
    expect(res.statusCode).toBe(404);
  });
});
