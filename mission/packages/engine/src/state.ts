import { readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import {
  MissionMetadataSchema, FeatureListSchema, HandoffReportSchema, ValidationReportSchema,
  type MissionMetadata, type FeatureList, type Feature, type HandoffReport,
  type ValidationReport, FeatureStatus,
} from "@mission/shared";

export class StateManager {
  readonly missionDir: string;

  constructor(private workdir: string) {
    this.missionDir = join(workdir, ".mission");
    this.ensureDirs();
  }

  private ensureDirs(): void {
    for (const sub of ["", "handoffs", "validations", "logs"]) {
      mkdirSync(join(this.missionDir, sub), { recursive: true });
    }
  }

  private atomicWrite(path: string, data: string): void {
    mkdirSync(dirname(path), { recursive: true });
    const tmp = join(dirname(path), `.tmp_${Date.now()}`);
    try {
      writeFileSync(tmp, data, "utf-8");
      renameSync(tmp, path);
    } catch (err) {
      try { unlinkSync(tmp); } catch {}
      throw err;
    }
  }

  private readJson<T>(path: string): T | null {
    try {
      return JSON.parse(readFileSync(path, "utf-8")) as T;
    } catch { return null; }
  }

  saveMetadata(meta: MissionMetadata): void {
    this.atomicWrite(join(this.missionDir, "mission.json"), JSON.stringify(meta, null, 2));
  }

  loadMetadata(): MissionMetadata | null {
    const data = this.readJson<any>(join(this.missionDir, "mission.json"));
    if (!data) return null;
    return MissionMetadataSchema.parse(data);
  }

  updateMetadataStatus(status: string, approved?: boolean): void {
    const meta = this.loadMetadata();
    if (!meta) throw new Error("No mission metadata to update");
    meta.status = status;
    if (approved !== undefined) meta.approved = approved;
    this.saveMetadata(meta);
  }

  saveFeatures(fl: FeatureList): void {
    this.atomicWrite(join(this.missionDir, "features.json"), JSON.stringify(fl, null, 2));
  }

  loadFeatures(): FeatureList | null {
    const data = this.readJson<any>(join(this.missionDir, "features.json"));
    if (!data) return null;
    return FeatureListSchema.parse(data);
  }

  updateFeatureStatus(featureId: string, status: FeatureStatus): void {
    const fl = this.loadFeatures();
    if (!fl) throw new Error("No features.json to update");
    const f = fl.features.find(f => f.id === featureId);
    if (f) f.status = status;
    this.saveFeatures(fl);
  }

  getPendingFeatures(): Feature[] {
    const fl = this.loadFeatures();
    if (!fl) return [];
    return fl.features
      .filter(f => f.status === "pending")
      .sort((a, b) => a.order - b.order);
  }

  incrementRetryCount(featureId: string): void {
    const fl = this.loadFeatures();
    if (!fl) throw new Error("No features.json to update");
    const f = fl.features.find(f => f.id === featureId);
    if (f) f.retry_count += 1;
    this.saveFeatures(fl);
  }

  saveHandoff(h: HandoffReport): void {
    this.atomicWrite(
      join(this.missionDir, "handoffs", `${h.feature_id}_handoff.json`),
      JSON.stringify(h, null, 2),
    );
  }

  loadHandoff(featureId: string): HandoffReport | null {
    const data = this.readJson<any>(join(this.missionDir, "handoffs", `${featureId}_handoff.json`));
    if (!data) return null;
    return HandoffReportSchema.parse(data);
  }

  saveValidation(v: ValidationReport): void {
    this.atomicWrite(
      join(this.missionDir, "validations", `${v.feature_id}_validation.json`),
      JSON.stringify(v, null, 2),
    );
  }

  loadValidation(featureId: string): ValidationReport | null {
    const data = this.readJson<any>(join(this.missionDir, "validations", `${featureId}_validation.json`));
    if (!data) return null;
    return ValidationReportSchema.parse(data);
  }
}
