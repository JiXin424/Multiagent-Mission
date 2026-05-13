export declare function saveMissionContext(workdir: string, missionId: string, goal: string, features: Array<{
    id: string;
    title: string;
    description: string;
    status: string;
}>, handoffs: Record<string, any>, validations: Record<string, any>): void;
export declare function loadMemoryIndex(workdir: string): string | null;
export declare function listMissionSummaries(workdir: string): Array<{
    mission_id: string;
    goal: string;
    date: string;
    total: number;
    passed: number;
    summary: string;
}>;
