import { z } from "zod";
export declare const FeatureStatus: z.ZodEnum<["pending", "in_progress", "completed", "failed", "blocked", "skipped"]>;
export type FeatureStatus = z.infer<typeof FeatureStatus>;
export declare const HandoffStatus: z.ZodEnum<["completed", "partial", "failed"]>;
export type HandoffStatus = z.infer<typeof HandoffStatus>;
export declare const Verdict: z.ZodEnum<["pass", "fail", "partial"]>;
export type Verdict = z.infer<typeof Verdict>;
export declare const FeatureSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    description: z.ZodString;
    status: z.ZodDefault<z.ZodEnum<["pending", "in_progress", "completed", "failed", "blocked", "skipped"]>>;
    order: z.ZodNumber;
    depends_on: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    assigned_worker: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    assigned_validator: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    retry_count: z.ZodDefault<z.ZodNumber>;
    assertion_ids: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    estimated_time_minutes: z.ZodDefault<z.ZodNumber>;
    actual_time_minutes: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    description: string;
    status: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped";
    order: number;
    depends_on: string[];
    assigned_worker: string | null;
    assigned_validator: string | null;
    retry_count: number;
    assertion_ids: string[];
    estimated_time_minutes: number;
    actual_time_minutes: number | null;
}, {
    id: string;
    title: string;
    description: string;
    order: number;
    status?: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped" | undefined;
    depends_on?: string[] | undefined;
    assigned_worker?: string | null | undefined;
    assigned_validator?: string | null | undefined;
    retry_count?: number | undefined;
    assertion_ids?: string[] | undefined;
    estimated_time_minutes?: number | undefined;
    actual_time_minutes?: number | null | undefined;
}>;
export type Feature = z.infer<typeof FeatureSchema>;
export declare const FeatureListSchema: z.ZodObject<{
    mission_id: z.ZodString;
    features: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        description: z.ZodString;
        status: z.ZodDefault<z.ZodEnum<["pending", "in_progress", "completed", "failed", "blocked", "skipped"]>>;
        order: z.ZodNumber;
        depends_on: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        assigned_worker: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        assigned_validator: z.ZodDefault<z.ZodNullable<z.ZodString>>;
        retry_count: z.ZodDefault<z.ZodNumber>;
        assertion_ids: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        estimated_time_minutes: z.ZodDefault<z.ZodNumber>;
        actual_time_minutes: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        description: string;
        status: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped";
        order: number;
        depends_on: string[];
        assigned_worker: string | null;
        assigned_validator: string | null;
        retry_count: number;
        assertion_ids: string[];
        estimated_time_minutes: number;
        actual_time_minutes: number | null;
    }, {
        id: string;
        title: string;
        description: string;
        order: number;
        status?: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped" | undefined;
        depends_on?: string[] | undefined;
        assigned_worker?: string | null | undefined;
        assigned_validator?: string | null | undefined;
        retry_count?: number | undefined;
        assertion_ids?: string[] | undefined;
        estimated_time_minutes?: number | undefined;
        actual_time_minutes?: number | null | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    mission_id: string;
    features: {
        id: string;
        title: string;
        description: string;
        status: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped";
        order: number;
        depends_on: string[];
        assigned_worker: string | null;
        assigned_validator: string | null;
        retry_count: number;
        assertion_ids: string[];
        estimated_time_minutes: number;
        actual_time_minutes: number | null;
    }[];
}, {
    mission_id: string;
    features?: {
        id: string;
        title: string;
        description: string;
        order: number;
        status?: "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped" | undefined;
        depends_on?: string[] | undefined;
        assigned_worker?: string | null | undefined;
        assigned_validator?: string | null | undefined;
        retry_count?: number | undefined;
        assertion_ids?: string[] | undefined;
        estimated_time_minutes?: number | undefined;
        actual_time_minutes?: number | null | undefined;
    }[] | undefined;
}>;
export type FeatureList = z.infer<typeof FeatureListSchema>;
export declare const CommandResultSchema: z.ZodObject<{
    cmd: z.ZodString;
    exit_code: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    cmd: string;
    exit_code: number;
}, {
    cmd: string;
    exit_code: number;
}>;
export type CommandResult = z.infer<typeof CommandResultSchema>;
export declare const HandoffReportSchema: z.ZodObject<{
    feature_id: z.ZodString;
    worker_id: z.ZodString;
    timestamp: z.ZodString;
    status: z.ZodEnum<["completed", "partial", "failed"]>;
    implemented: z.ZodArray<z.ZodString, "many">;
    not_implemented: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    commands_run: z.ZodArray<z.ZodObject<{
        cmd: z.ZodString;
        exit_code: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        cmd: string;
        exit_code: number;
    }, {
        cmd: string;
        exit_code: number;
    }>, "many">;
    issues_discovered: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    procedures_followed: z.ZodBoolean;
    files_changed: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    lines_added: z.ZodDefault<z.ZodNumber>;
    lines_removed: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    status: "completed" | "failed" | "partial";
    feature_id: string;
    worker_id: string;
    timestamp: string;
    implemented: string[];
    not_implemented: string[];
    commands_run: {
        cmd: string;
        exit_code: number;
    }[];
    issues_discovered: string[];
    procedures_followed: boolean;
    files_changed: string[];
    lines_added: number;
    lines_removed: number;
}, {
    status: "completed" | "failed" | "partial";
    feature_id: string;
    worker_id: string;
    timestamp: string;
    implemented: string[];
    commands_run: {
        cmd: string;
        exit_code: number;
    }[];
    procedures_followed: boolean;
    not_implemented?: string[] | undefined;
    issues_discovered?: string[] | undefined;
    files_changed?: string[] | undefined;
    lines_added?: number | undefined;
    lines_removed?: number | undefined;
}>;
export type HandoffReport = z.infer<typeof HandoffReportSchema>;
export declare const AssertionResultSchema: z.ZodObject<{
    id: z.ZodString;
    description: z.ZodString;
    status: z.ZodString;
    evidence: z.ZodDefault<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    id: string;
    description: string;
    status: string;
    evidence: string | null;
}, {
    id: string;
    description: string;
    status: string;
    evidence?: string | null | undefined;
}>;
export type AssertionResult = z.infer<typeof AssertionResultSchema>;
export declare const CodeReviewIssueSchema: z.ZodObject<{
    severity: z.ZodString;
    file: z.ZodString;
    line: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    description: z.ZodString;
}, "strip", z.ZodTypeAny, {
    description: string;
    severity: string;
    file: string;
    line: number | null;
}, {
    description: string;
    severity: string;
    file: string;
    line?: number | null | undefined;
}>;
export type CodeReviewIssue = z.infer<typeof CodeReviewIssueSchema>;
export declare const ValidationReportSchema: z.ZodObject<{
    feature_id: z.ZodString;
    validator_id: z.ZodString;
    timestamp: z.ZodString;
    verdict: z.ZodEnum<["pass", "fail", "partial"]>;
    assertion_results: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        description: z.ZodString;
        status: z.ZodString;
        evidence: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        description: string;
        status: string;
        evidence: string | null;
    }, {
        id: string;
        description: string;
        status: string;
        evidence?: string | null | undefined;
    }>, "many">;
    pass_rate: z.ZodNumber;
    code_review_issues: z.ZodDefault<z.ZodArray<z.ZodObject<{
        severity: z.ZodString;
        file: z.ZodString;
        line: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
        description: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        description: string;
        severity: string;
        file: string;
        line: number | null;
    }, {
        description: string;
        severity: string;
        file: string;
        line?: number | null | undefined;
    }>, "many">>;
    test_results: z.ZodDefault<z.ZodNullable<z.ZodUnknown>>;
    fix_suggestions: z.ZodDefault<z.ZodArray<z.ZodUnknown, "many">>;
    overall_assessment: z.ZodString;
}, "strip", z.ZodTypeAny, {
    feature_id: string;
    timestamp: string;
    validator_id: string;
    verdict: "partial" | "pass" | "fail";
    assertion_results: {
        id: string;
        description: string;
        status: string;
        evidence: string | null;
    }[];
    pass_rate: number;
    code_review_issues: {
        description: string;
        severity: string;
        file: string;
        line: number | null;
    }[];
    fix_suggestions: unknown[];
    overall_assessment: string;
    test_results?: unknown;
}, {
    feature_id: string;
    timestamp: string;
    validator_id: string;
    verdict: "partial" | "pass" | "fail";
    assertion_results: {
        id: string;
        description: string;
        status: string;
        evidence?: string | null | undefined;
    }[];
    pass_rate: number;
    overall_assessment: string;
    code_review_issues?: {
        description: string;
        severity: string;
        file: string;
        line?: number | null | undefined;
    }[] | undefined;
    test_results?: unknown;
    fix_suggestions?: unknown[] | undefined;
}>;
export type ValidationReport = z.infer<typeof ValidationReportSchema>;
export declare const MissionConfigSchema: z.ZodObject<{
    model: z.ZodDefault<z.ZodString>;
    max_retries: z.ZodDefault<z.ZodNumber>;
    max_fix_ratio: z.ZodDefault<z.ZodNumber>;
    timeout_multiplier: z.ZodDefault<z.ZodNumber>;
    workspace_mode: z.ZodDefault<z.ZodEnum<["standalone", "direct"]>>;
    budget_usd: z.ZodDefault<z.ZodNumber>;
    prompt_dir: z.ZodDefault<z.ZodString>;
    role_models: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodString>>;
    allowed_tools: z.ZodDefault<z.ZodString>;
    settings_path: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    model: string;
    max_retries: number;
    max_fix_ratio: number;
    timeout_multiplier: number;
    workspace_mode: "standalone" | "direct";
    budget_usd: number;
    prompt_dir: string;
    role_models: Record<string, string>;
    allowed_tools: string;
    settings_path: string;
}, {
    model?: string | undefined;
    max_retries?: number | undefined;
    max_fix_ratio?: number | undefined;
    timeout_multiplier?: number | undefined;
    workspace_mode?: "standalone" | "direct" | undefined;
    budget_usd?: number | undefined;
    prompt_dir?: string | undefined;
    role_models?: Record<string, string> | undefined;
    allowed_tools?: string | undefined;
    settings_path?: string | undefined;
}>;
export type MissionConfig = z.infer<typeof MissionConfigSchema>;
export declare const MissionMetadataSchema: z.ZodObject<{
    id: z.ZodString;
    goal: z.ZodString;
    status: z.ZodDefault<z.ZodString>;
    created_at: z.ZodString;
    approved: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    id: string;
    status: string;
    goal: string;
    created_at: string;
    approved: boolean;
}, {
    id: string;
    goal: string;
    created_at: string;
    status?: string | undefined;
    approved?: boolean | undefined;
}>;
export type MissionMetadata = z.infer<typeof MissionMetadataSchema>;
export declare const AgentEventSchema: z.ZodObject<{
    type: z.ZodString;
    role: z.ZodString;
    feature_id: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    data: z.ZodString;
    timestamp: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    type: string;
    feature_id: string | null;
    timestamp: number;
    role: string;
    data: string;
}, {
    type: string;
    role: string;
    data: string;
    feature_id?: string | null | undefined;
    timestamp?: number | undefined;
}>;
export type AgentEvent = z.infer<typeof AgentEventSchema>;
export declare const BudgetEntrySchema: z.ZodObject<{
    role: z.ZodString;
    feature_id: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    duration_seconds: z.ZodNumber;
    exit_code: z.ZodNumber;
    success: z.ZodBoolean;
}, "strip", z.ZodTypeAny, {
    exit_code: number;
    feature_id: string | null;
    role: string;
    duration_seconds: number;
    success: boolean;
}, {
    exit_code: number;
    role: string;
    duration_seconds: number;
    success: boolean;
    feature_id?: string | null | undefined;
}>;
export type BudgetEntry = z.infer<typeof BudgetEntrySchema>;
export declare const LogEntrySchema: z.ZodObject<{
    timestamp: z.ZodString;
    event: z.ZodString;
    role: z.ZodString;
    feature_id: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    duration_seconds: z.ZodDefault<z.ZodNullable<z.ZodNumber>>;
    success: z.ZodDefault<z.ZodNullable<z.ZodBoolean>>;
    detail: z.ZodDefault<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    feature_id: string | null;
    timestamp: string;
    role: string;
    duration_seconds: number | null;
    success: boolean | null;
    event: string;
    detail: string | null;
}, {
    timestamp: string;
    role: string;
    event: string;
    feature_id?: string | null | undefined;
    duration_seconds?: number | null | undefined;
    success?: boolean | null | undefined;
    detail?: string | null | undefined;
}>;
export type LogEntry = z.infer<typeof LogEntrySchema>;
