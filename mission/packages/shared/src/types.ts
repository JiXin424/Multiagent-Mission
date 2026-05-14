import { z } from "zod";

// --- Enums ---

export const FeatureStatus = z.enum([
  "pending", "in_progress", "completed", "failed", "blocked", "skipped",
]);
export type FeatureStatus = z.infer<typeof FeatureStatus>;

export const HandoffStatus = z.enum(["completed", "partial", "failed"]);
export type HandoffStatus = z.infer<typeof HandoffStatus>;

export const Verdict = z.enum(["pass", "fail", "partial"]);
export type Verdict = z.infer<typeof Verdict>;

// --- Models ---

export const FeatureSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: FeatureStatus.default("pending"),
  order: z.number().int(),
  depends_on: z.array(z.string()).default([]),
  assigned_worker: z.string().nullable().default(null),
  assigned_validator: z.string().nullable().default(null),
  retry_count: z.number().int().nonnegative().default(0),
  assertion_ids: z.array(z.string()).default([]),
  estimated_time_minutes: z.number().int().positive().default(60),
  actual_time_minutes: z.number().nullable().default(null),
});
export type Feature = z.infer<typeof FeatureSchema>;

export const FeatureListSchema = z.object({
  mission_id: z.string(),
  features: z.array(FeatureSchema).default([]),
});
export type FeatureList = z.infer<typeof FeatureListSchema>;

export const CommandResultSchema = z.object({
  cmd: z.string(),
  exit_code: z.number().int(),
});
export type CommandResult = z.infer<typeof CommandResultSchema>;

export const HandoffReportSchema = z.object({
  feature_id: z.string(),
  worker_id: z.string(),
  timestamp: z.string(),
  status: HandoffStatus,
  implemented: z.unknown().transform(v => {
    if (Array.isArray(v)) return v.map(String);
    if (typeof v === "boolean") return v ? ["all"] : [];
    if (typeof v === "string") return [v];
    return [];
  }),
  not_implemented: z.array(z.string()).default([]),
  commands_run: z.unknown().transform(v => {
    if (!Array.isArray(v)) return [];
    return v.map((item: any) => {
      if (typeof item === "string") return { cmd: item, exit_code: 0 };
      if (typeof item === "number") return { cmd: String(item), exit_code: 0 };
      return {
        cmd: String(item?.cmd ?? item?.command ?? ""),
        exit_code: typeof item?.exit_code === "number" ? item.exit_code : 0,
      };
    });
  }),
  issues_discovered: z.array(z.string()).default([]),
  procedures_followed: z.unknown().transform(v => {
    if (typeof v === "boolean") return v;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === "string") return v.toLowerCase() === "true" || v.toLowerCase() === "yes";
    return true;
  }),
  files_changed: z.array(z.string()).default([]),
  lines_added: z.number().default(0),
  lines_removed: z.number().default(0),
});
export type HandoffReport = z.infer<typeof HandoffReportSchema>;

export const AssertionResultSchema = z.object({
  id: z.string(),
  description: z.string(),
  status: z.string(),
  evidence: z.string().nullable().default(null),
});
export type AssertionResult = z.infer<typeof AssertionResultSchema>;

export const CodeReviewIssueSchema = z.object({
  severity: z.string(),
  file: z.string(),
  line: z.number().nullable().default(null),
  description: z.string(),
});
export type CodeReviewIssue = z.infer<typeof CodeReviewIssueSchema>;

function normalizeAssertions(val: unknown): AssertionResult[] {
  if (typeof val !== "object" || val === null) return [];
  if (Array.isArray(val)) {
    return val.map((item: any) => ({
      id: String(item.id ?? item.assertion_id ?? item.name ?? ""),
      description: String(item.description ?? item.message ?? ""),
      status: String(item.status ?? item.result ?? item.passed ?? "unknown"),
      evidence: item.evidence ? String(item.evidence) : null,
    }));
  }
  return Object.entries(val).map(([id, v]: [string, any]) => ({
    id,
    description: String(v?.description ?? ""),
    status: String(v?.result ?? v?.status ?? "unknown"),
    evidence: v?.evidence ? String(v.evidence) : null,
  }));
}

export const ValidationReportSchema = z.object({
  feature_id: z.string(),
  validator_id: z.string().default("validator"),
  timestamp: z.string().default(() => new Date().toISOString()),
  verdict: Verdict,
  assertion_results: z.unknown().transform(normalizeAssertions),
  pass_rate: z.unknown().transform(v => {
    if (typeof v === "number") return Math.min(1, Math.max(0, v));
    if (typeof v === "string") { const n = parseFloat(v); return isNaN(n) ? 1 : Math.min(1, Math.max(0, n)); }
    return 1;
  }).default(1),
  code_review_issues: z.unknown().transform(v => {
    if (!Array.isArray(v)) return [];
    return v.map((item: any) => {
      if (typeof item === "string") return { severity: "info", file: "", line: null, description: item };
      return {
        severity: String(item.severity ?? "info"),
        file: String(item.file ?? item.path ?? ""),
        line: typeof item.line === "number" ? item.line : null,
        description: String(item.description ?? item.message ?? item.issue ?? ""),
      };
    });
  }).default([]),
  test_results: z.unknown().nullable().default(null),
  fix_suggestions: z.unknown().transform(v => Array.isArray(v) ? v : []).default([]),
  overall_assessment: z.string().default(""),
});
export type ValidationReport = z.infer<typeof ValidationReportSchema>;

export const MissionConfigSchema = z.object({
  model: z.string().default("glm-5-turbo"),
  api_key: z.string().default(""),
  base_url: z.string().default(""),
  max_retries: z.number().int().nonnegative().default(3),
  max_fix_ratio: z.number().positive().default(0.5),
  timeout_multiplier: z.number().positive().default(1.5),
  workspace_mode: z.enum(["standalone", "direct"]).default("standalone"),
  budget_usd: z.number().positive().default(10.0),
  prompt_dir: z.string().default("prompts"),
  role_models: z.record(z.string()).default({}),
  allowed_tools: z.string().default("Bash,Edit,Read,Write"),
  settings_path: z.string().default(""),
});
export type MissionConfig = z.infer<typeof MissionConfigSchema>;

export const MissionMetadataSchema = z.object({
  id: z.string(),
  goal: z.string(),
  status: z.string().default("created"),
  created_at: z.string(),
  approved: z.boolean().default(false),
});
export type MissionMetadata = z.infer<typeof MissionMetadataSchema>;

// --- Events ---

export const AgentEventSchema = z.object({
  type: z.string(),
  role: z.string(),
  feature_id: z.string().nullable().default(null),
  data: z.string(),
  timestamp: z.number().default(() => Date.now() / 1000),
});
export type AgentEvent = z.infer<typeof AgentEventSchema>;

// --- Budget ---

export const BudgetEntrySchema = z.object({
  role: z.string(),
  feature_id: z.string().nullable().default(null),
  duration_seconds: z.number(),
  exit_code: z.number().int(),
  success: z.boolean(),
});
export type BudgetEntry = z.infer<typeof BudgetEntrySchema>;

export const LogEntrySchema = z.object({
  timestamp: z.string(),
  event: z.string(),
  role: z.string(),
  feature_id: z.string().nullable().default(null),
  duration_seconds: z.number().nullable().default(null),
  success: z.boolean().nullable().default(null),
  detail: z.string().nullable().default(null),
});
export type LogEntry = z.infer<typeof LogEntrySchema>;
