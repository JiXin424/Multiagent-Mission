import type { FeatureDetail as FeatureDetailType } from '../types'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'
import StatusBadge from './StatusBadge'

interface Props {
  detail: FeatureDetailType
}

export default function FeatureDetail({ detail }: Props) {
  const { lang } = useLang()
  const { feature, handoff, validation } = detail

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 space-y-5">
      {/* Feature Info */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <h2 className="text-lg font-bold text-white">{feature.id}: {feature.title}</h2>
          <StatusBadge status={feature.status} />
        </div>
        <p className="text-sm text-gray-400">{feature.description}</p>
        {feature.depends_on.length > 0 && (
          <p className="text-xs text-gray-500 mt-1">{text('depends_on', lang)}{feature.depends_on.join(', ')}</p>
        )}
      </div>

      {/* Assertions */}
      {validation && (
        <div>
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-2">
            {text('assertions', lang)} ({validation.assertion_results.filter(a => a.status === 'pass').length}/{validation.assertion_results.length} {text('pass_short', lang)})
          </h3>
          <div className="space-y-1">
            {validation.assertion_results.map((a) => (
              <div key={a.id} className="flex items-start gap-2 px-3 py-2 bg-gray-800/50 rounded">
                <span className={`text-sm font-mono ${a.status === 'pass' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {a.status === 'pass' ? '✓' : '✗'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 font-mono">{a.id}</span>
                    <span className="text-sm text-gray-300">{a.description}</span>
                  </div>
                  {a.evidence && (
                    <p className="text-xs text-gray-500 mt-0.5">{a.evidence}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-3 text-sm">
            <span className="text-gray-400">{text('pass_rate', lang)}{(validation.pass_rate * 100).toFixed(0)}%</span>
            <StatusBadge status={validation.verdict} />
          </div>
        </div>
      )}

      {/* Code Review Issues */}
      {validation && validation.code_review_issues.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-2">
            {text('code_review', lang)}
          </h3>
          <div className="space-y-1">
            {validation.code_review_issues.map((issue, i) => (
              <div key={i} className={`px-3 py-2 rounded text-sm
                ${issue.severity === 'high' ? 'bg-red-900/20 border-l-2 border-red-500' :
                  issue.severity === 'medium' ? 'bg-yellow-900/20 border-l-2 border-yellow-500' :
                  'bg-gray-800/50 border-l-2 border-gray-600'}`}>
                <span className="text-gray-400">{issue.file}{issue.line ? `:${issue.line}` : ''}</span>
                <p className="text-gray-300">{issue.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Handoff */}
      {handoff && (
        <div>
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-2">
            {text('handoff_report', lang)}
          </h3>
          <div className="bg-gray-800/50 rounded p-3 space-y-2 text-sm">
            <div>
              <span className="text-gray-500">{text('worker', lang)}</span>
              <span className="text-gray-300 ml-2">{handoff.worker_id}</span>
            </div>
            <div>
              <span className="text-gray-500">{text('implemented', lang)}</span>
              <ul className="ml-4 text-gray-300 list-disc">
                {handoff.implemented.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            {handoff.files_changed.length > 0 && (
              <div>
                <span className="text-gray-500">{text('files_changed', lang)}</span>
                <span className="text-gray-400 ml-2 font-mono text-xs">
                  {handoff.files_changed.join(', ')}
                </span>
              </div>
            )}
            <div className="flex gap-4 text-xs text-gray-500">
              <span>+{handoff.lines_added} {text('lines', lang)}</span>
              <span>-{handoff.lines_removed} {text('lines', lang)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Fix Suggestions */}
      {validation && validation.fix_suggestions.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-2">
            {text('fix_suggestions', lang)}
          </h3>
          <ul className="space-y-1 text-sm text-gray-300 list-disc ml-4">
            {validation.fix_suggestions.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
      )}

      {/* Test Results */}
      {validation?.test_results && (
        <div className="text-sm text-gray-400">
          {text('tests', lang)}{validation.test_results.passed}/{validation.test_results.total} {text('passed', lang)}
          {validation.test_results.failed > 0 && (
            <span className="text-red-400 ml-1">({validation.test_results.failed} {text('failed_count', lang)})</span>
          )}
        </div>
      )}
    </div>
  )
}
