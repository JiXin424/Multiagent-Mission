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
  implemented: z.array(z.string()),
  not_implemented: z.array(z.string()).default([]),
  commands_run: z.array(CommandResultSchema),
  issues_discovered: z.array(z.string()).default([]),
  procedures_followed: z.boolean(),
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

export const ValidationReportSchema = z.object({
  feature_id: z.string(),
  validator_id: z.string(),
  timestamp: z.string(),
  verdict: Verdict,
  assertion_results: z.array(AssertionResultSchema),
  pass_rate: z.number().min(0).max(1),
  code_review_issues: z.array(CodeReviewIssueSchema).default([]),
  test_results: z.unknown().nullable().default(null),
  fix_suggestions: z.array(z.unknown()).default([]),
  overall_assessment: z.string(),
});
export type ValidationReport = z.infer<typeof ValidationReportSchema>;

export const MissionConfigSchema = z.object({
  model: z.string().default("glm-5-turbo"),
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
