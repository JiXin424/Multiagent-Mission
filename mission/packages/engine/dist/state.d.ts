import { type MissionMetadata, type FeatureList, type Feature, type HandoffReport, type ValidationReport, FeatureStatus } from "@mission/shared";
export declare class StateManager {
    private workdir;
    readonly missionDir: string;
    constructor(workdir: string);
    private ensureDirs;
    private atomicWrite;
    private readJson;
    saveMetadata(meta: MissionMetadata): void;
    loadMetadata(): MissionMetadata | null;
    updateMetadataStatus(status: string, approved?: boolean): void;
    saveFeatures(fl: FeatureList): void;
    loadFeatures(): FeatureList | null;
    updateFeatureStatus(featureId: string, status: FeatureStatus): void;
    getPendingFeatures(): Feature[];
    incrementRetryCount(featureId: string): void;
    saveHandoff(h: HandoffReport): void;
    loadHandoff(featureId: string): HandoffReport | null;
    saveValidation(v: ValidationReport): void;
    loadValidation(featureId: string): ValidationReport | null;
}
