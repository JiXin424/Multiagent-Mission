import { readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import { MissionMetadataSchema, FeatureListSchema, HandoffReportSchema, ValidationReportSchema, } from "@mission/shared";
export class StateManager {
    workdir;
    missionDir;
    constructor(workdir) {
        this.workdir = workdir;
        this.missionDir = join(workdir, ".mission");
        this.ensureDirs();
    }
    ensureDirs() {
        for (const sub of ["", "handoffs", "validations", "logs"]) {
            mkdirSync(join(this.missionDir, sub), { recursive: true });
        }
    }
    atomicWrite(path, data) {
        mkdirSync(dirname(path), { recursive: true });
        const tmp = join(dirname(path), `.tmp_${Date.now()}`);
        try {
            writeFileSync(tmp, data, "utf-8");
            renameSync(tmp, path);
        }
        catch (err) {
            try {
                unlinkSync(tmp);
            }
            catch { }
            throw err;
        }
    }
    readJson(path) {
        try {
            return JSON.parse(readFileSync(path, "utf-8"));
        }
        catch {
            return null;
        }
    }
    saveMetadata(meta) {
        this.atomicWrite(join(this.missionDir, "mission.json"), JSON.stringify(meta, null, 2));
    }
    loadMetadata() {
        const data = this.readJson(join(this.missionDir, "mission.json"));
        if (!data)
            return null;
        return MissionMetadataSchema.parse(data);
    }
    updateMetadataStatus(status, approved) {
        const meta = this.loadMetadata();
        if (!meta)
            throw new Error("No mission metadata to update");
        meta.status = status;
        if (approved !== undefined)
            meta.approved = approved;
        this.saveMetadata(meta);
    }
    saveFeatures(fl) {
        this.atomicWrite(join(this.missionDir, "features.json"), JSON.stringify(fl, null, 2));
    }
    loadFeatures() {
        const data = this.readJson(join(this.missionDir, "features.json"));
        if (!data)
            return null;
        return FeatureListSchema.parse(data);
    }
    updateFeatureStatus(featureId, status) {
        const fl = this.loadFeatures();
        if (!fl)
            throw new Error("No features.json to update");
        const f = fl.features.find(f => f.id === featureId);
        if (f)
            f.status = status;
        this.saveFeatures(fl);
    }
    getPendingFeatures() {
        const fl = this.loadFeatures();
        if (!fl)
            return [];
        return fl.features
            .filter(f => f.status === "pending")
            .sort((a, b) => a.order - b.order);
    }
    incrementRetryCount(featureId) {
        const fl = this.loadFeatures();
        if (!fl)
            throw new Error("No features.json to update");
        const f = fl.features.find(f => f.id === featureId);
        if (f)
            f.retry_count += 1;
        this.saveFeatures(fl);
    }
    saveHandoff(h) {
        this.atomicWrite(join(this.missionDir, "handoffs", `${h.feature_id}_handoff.json`), JSON.stringify(h, null, 2));
    }
    loadHandoff(featureId) {
        const data = this.readJson(join(this.missionDir, "handoffs", `${featureId}_handoff.json`));
        if (!data)
            return null;
        return HandoffReportSchema.parse(data);
    }
    saveValidation(v) {
        this.atomicWrite(join(this.missionDir, "validations", `${v.feature_id}_validation.json`), JSON.stringify(v, null, 2));
    }
    loadValidation(featureId) {
        const data = this.readJson(join(this.missionDir, "validations", `${featureId}_validation.json`));
        if (!data)
            return null;
        return ValidationReportSchema.parse(data);
    }
}
//# sourceMappingURL=state.js.map