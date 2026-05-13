import { StateManager, BudgetTracker } from "@mission/engine";
import { readFileSync, existsSync } from "fs";
import { join } from "path";
export async function registerRoutes(app, opts) {
    const { workdir } = opts;
    app.get("/api/mission", async (_req, reply) => {
        const sm = new StateManager(workdir);
        const meta = sm.loadMetadata();
        if (!meta)
            return reply.code(404).send({ error: "No mission found" });
        return meta;
    });
    app.get("/api/features", async (_req, reply) => {
        const sm = new StateManager(workdir);
        const fl = sm.loadFeatures();
        if (!fl)
            return reply.code(404).send({ error: "No features found" });
        const features = fl.features;
        const counts = { completed: 0, pending: 0, in_progress: 0, failed: 0, blocked: 0 };
        for (const f of features) {
            if (f.status in counts)
                counts[f.status]++;
        }
        return { mission_id: fl.mission_id, features, summary: { total: features.length, ...counts } };
    });
    app.get("/api/features/:featureId", async (req, reply) => {
        const sm = new StateManager(workdir);
        const fl = sm.loadFeatures();
        if (!fl)
            return reply.code(404).send({ error: "No features found" });
        const feature = fl.features.find(f => f.id === req.params.featureId);
        if (!feature)
            return reply.code(404).send({ error: `Feature ${req.params.featureId} not found` });
        return {
            feature,
            handoff: sm.loadHandoff(req.params.featureId),
            validation: sm.loadValidation(req.params.featureId),
        };
    });
    app.get("/api/contract", async (_req, reply) => {
        const path = join(workdir, ".mission", "validation_contract.md");
        if (!existsSync(path))
            return reply.code(404).send({ error: "No contract found" });
        return { content: readFileSync(path, "utf-8") };
    });
    app.get("/api/budget", async () => {
        const tracker = new BudgetTracker(workdir);
        return tracker.getSummary();
    });
    app.get("/api/control/status", async () => {
        return { running: false, error: null };
    });
}
//# sourceMappingURL=routes.js.map