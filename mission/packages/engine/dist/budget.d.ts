interface BudgetEntry {
    role: string;
    feature_id: string | null;
    duration_seconds: number;
    exit_code: number;
    success: boolean;
}
export declare class BudgetTracker {
    private logDir;
    private budgetPath;
    constructor(workdir: string);
    logAgentResult(opts: {
        role: string;
        featureId: string | null;
        durationSeconds: number;
        exitCode: number;
        success: boolean;
        detail?: string;
    }): void;
    logEvent(event: string, detail?: string): void;
    getSummary(): {
        entries: BudgetEntry[];
        total_seconds: number;
        agent_runs: number;
    };
    private updateBudget;
    private readBudget;
}
export {};
