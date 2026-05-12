export type Lang = 'zh' | 'en'

const t: Record<string, Record<Lang, string>> = {
  // App bar
  'mission_control': { zh: '任务控制台', en: 'Mission Control' },
  'connected': { zh: '● 已连接', en: '● Connected' },
  'disconnected': { zh: '○ 已断开', en: '○ Disconnected' },
  'waiting': { zh: '等待任务数据...', en: 'Waiting for mission data...' },
  'connecting': { zh: '正在连接服务器...', en: 'Connecting to server...' },
  'run_hint': { zh: '运行', en: 'Run' },
  'to_start': { zh: '以启动服务', en: 'to start.' },

  // MissionHeader
  'progress': { zh: '进度', en: 'Progress' },
  'features': { zh: '个特性', en: 'features' },
  'running': { zh: '运行中', en: 'running' },
  'failed': { zh: '已失败', en: 'failed' },
  'blocked': { zh: '已阻塞', en: 'blocked' },
  'created': { zh: '创建于', en: 'Created' },

  // FeatureTimeline
  'feature_timeline': { zh: '特性时间线', en: 'Feature Timeline' },
  'no_features': { zh: '暂无特性', en: 'No features yet' },
  'retry': { zh: '重试 #', en: 'retry #' },

  // FeatureDetail
  'depends_on': { zh: '依赖于: ', en: 'Depends on: ' },
  'assertions': { zh: '断言验证', en: 'Assertions' },
  'pass_rate': { zh: '通过率: ', en: 'Pass rate: ' },
  'code_review': { zh: '代码审查问题', en: 'Code Review Issues' },
  'handoff_report': { zh: '交接报告', en: 'Handoff Report' },
  'worker': { zh: '工作者: ', en: 'Worker: ' },
  'implemented': { zh: '已实现:', en: 'Implemented:' },
  'files_changed': { zh: '变更文件: ', en: 'Files changed: ' },
  'lines': { zh: '行', en: 'lines' },
  'fix_suggestions': { zh: '修复建议', en: 'Fix Suggestions' },
  'tests': { zh: '测试: ', en: 'Tests: ' },
  'passed': { zh: '通过', en: 'passed' },
  'pass_short': { zh: '通过', en: 'pass' },
  'failed_count': { zh: '失败', en: 'failed' },

  // ContractView
  'validation_contract': { zh: '验证合同', en: 'Validation Contract' },

  // Status labels
  'status_completed': { zh: '已完成', en: 'completed' },
  'status_in_progress': { zh: '进行中', en: 'in progress' },
  'status_pending': { zh: '待处理', en: 'pending' },
  'status_failed': { zh: '已失败', en: 'failed' },
  'status_blocked': { zh: '已阻塞', en: 'blocked' },
  'status_running': { zh: '运行中', en: 'running' },
  'status_planning': { zh: '规划中', en: 'planning' },
  'status_planned': { zh: '已规划', en: 'planned' },
  'status_approved': { zh: '已审批', en: 'approved' },
  'status_created': { zh: '已创建', en: 'created' },
  'status_pass': { zh: '通过', en: 'pass' },
  'status_fail': { zh: '未通过', en: 'fail' },
  'status_partial': { zh: '部分', en: 'partial' },
  'status_skipped': { zh: '已跳过', en: 'skipped' },
}

export function text(key: string, lang: Lang): string {
  return t[key]?.[lang] ?? t[key]?.en ?? key
}

export function statusLabel(status: string, lang: Lang): string {
  const key = `status_${status}`
  return t[key]?.[lang] ?? status.replace('_', ' ')
}
