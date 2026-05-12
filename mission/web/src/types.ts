export type Lang = 'zh' | 'en'

export interface Mission {
  id: string
  goal: string
  status: string
  created_at: string
  approved: boolean
}

export interface Feature {
  id: string
  title: string
  description: string
  status: string
  order: number
  depends_on: string[]
  assigned_worker: string | null
  assigned_validator: string | null
  retry_count: number
  assertion_ids: string[]
  estimated_time_minutes: number
  actual_time_minutes: number | null
}

export interface Handoff {
  feature_id: string
  worker_id: string
  timestamp: string
  status: string
  implemented: string[]
  not_implemented: string[]
  commands_run: { cmd: string; exit_code: number }[]
  issues_discovered: string[]
  procedures_followed: boolean
  files_changed: string[]
  lines_added: number
  lines_removed: number
}

export interface AssertionResult {
  id: string
  description: string
  status: string
  evidence: string | null
}

export interface Validation {
  feature_id: string
  validator_id: string
  timestamp: string
  verdict: string
  assertion_results: AssertionResult[]
  pass_rate: number
  code_review_issues: { severity: string; file: string; line: number | null; description: string }[]
  test_results: { total: number; passed: number; failed: number } | null
  fix_suggestions: string[]
  overall_assessment: string
}

export interface FeatureDetail {
  feature: Feature
  handoff: Handoff | null
  validation: Validation | null
}

export interface Summary {
  total: number
  completed: number
  pending: number
  in_progress: number
  failed: number
  blocked: number
}

export interface StateUpdate {
  type: string
  mission: Mission
  features: Feature[]
  summary: Summary
}
