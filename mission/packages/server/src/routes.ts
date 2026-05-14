import type { FastifyInstance } from "fastify";
import { StateManager, BudgetTracker, MissionEngine, getEventBus, resetEventBus } from "@mission/engine";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

let runningEngine: MissionEngine | null = null;

export async function registerRoutes(app: FastifyInstance, opts: { workdir: string }) {
  const { workdir } = opts;

  app.get("/api/mission", async (_req, reply) => {
    const sm = new StateManager(workdir);
    const meta = sm.loadMetadata();
    if (!meta) return reply.code(404).send({ error: "No mission found" });
    return meta;
  });

  app.get("/api/features", async (_req, reply) => {
    const sm = new StateManager(workdir);
    const fl = sm.loadFeatures();
    if (!fl) return reply.code(404).send({ error: "No features found" });
    const features = fl.features;
    const counts: Record<string, number> = { completed: 0, pending: 0, in_progress: 0, failed: 0, blocked: 0 };
    for (const f of features) { if (f.status in counts) counts[f.status]++; }
    return { mission_id: fl.mission_id, features, summary: { total: features.length, ...counts } };
  });

  app.get("/api/features/:featureId", async (req: any, reply) => {
    const sm = new StateManager(workdir);
    const fl = sm.loadFeatures();
    if (!fl) return reply.code(404).send({ error: "No features found" });
    const feature = fl.features.find(f => f.id === req.params.featureId);
    if (!feature) return reply.code(404).send({ error: `Feature ${req.params.featureId} not found` });
    return {
      feature,
      handoff: sm.loadHandoff(req.params.featureId),
      validation: sm.loadValidation(req.params.featureId),
    };
  });

  app.get("/api/contract", async (_req, reply) => {
    const path = join(workdir, ".mission", "validation_contract.md");
    if (!existsSync(path)) return reply.code(404).send({ error: "No contract found" });
    return { content: readFileSync(path, "utf-8") };
  });

  app.get("/api/budget", async () => {
    const tracker = new BudgetTracker(workdir);
    return tracker.getSummary();
  });

  app.get("/api/control/status", async () => {
    return { running: runningEngine !== null, error: null };
  });

  // Start a mission from the web dashboard
  app.post("/api/control/run", async (req: any, reply) => {
    if (runningEngine) return reply.code(409).send({ detail: "Mission already running" });

    const { goal, auto_approve } = req.body as { goal?: string; auto_approve?: boolean };
    if (!goal) return reply.code(400).send({ detail: "goal is required" });

    const engine = new MissionEngine(workdir);
    runningEngine = engine;

    // Run async — don't block the response
    const runPromise = engine.run(goal, { autoApprove: auto_approve ?? true });
    runPromise.catch(() => {}).finally(() => { runningEngine = null; });

    return { status: "started", goal };
  });

  // Test events endpoint — sends fake events through the bus for UI testing
  app.post("/api/control/test-events", async () => {
    const bus = getEventBus();
    const roles = ["orchestrator", "worker", "validator"];
    let i = 0;
    const interval = setInterval(() => {
      const role = roles[i % 3];
      bus.emit("agent_stdout", {
        type: "agent_stdout", role, feature_id: i < 3 ? null : `F00${(i % 3) + 1}`,
        data: i < 3 ? `[STATUS] Test event ${i + 1} from ${role}` : `Token output from ${role}...`,
        timestamp: Date.now() / 1000,
      });
      i++;
      if (i >= 12) clearInterval(interval);
    }, 500);
    return { status: "sending test events" };
  });

  // Reset mission state
  app.post("/api/control/reset", async () => {
    runningEngine = null;
    resetEventBus();
    return { status: "reset" };
  });
}
