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
  fix_suggestions: (string | { assertion?: string; file?: string; suggestion?: string; [k: string]: unknown })[]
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

// Real-time agent event types
export interface AgentEvent {
  type: 'agent_start' | 'agent_stdout' | 'agent_stderr' | 'agent_end'
  role: 'orchestrator' | 'worker' | 'validator'
  feature_id: string | null
  data: string
  timestamp: number
}

export interface AgentEventData {
  type: 'agent_event'
  event: AgentEvent
}

export interface EventHistory {
  type: 'event_history'
  events: AgentEvent[]
}

export type WsMessage = StateUpdate | AgentEventData | EventHistory

// Agent role info
export interface AgentInfo {
  role: 'orchestrator' | 'worker' | 'validator'
  status: 'idle' | 'running' | 'success' | 'error'
  featureId: string | null
  lines: { text: string; type: 'stdout' | 'stderr' | 'system'; timestamp: number }[]
  startedAt: number | null
}
