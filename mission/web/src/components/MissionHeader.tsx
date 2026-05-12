import type { Mission, Summary } from '../types'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'
import StatusBadge from './StatusBadge'

interface Props {
  mission: Mission
  summary: Summary
}

export default function MissionHeader({ mission, summary }: Props) {
  const { lang } = useLang()
  const pct = summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h1 className="text-xl font-bold text-white">{mission.goal}</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Mission {mission.id} &middot; {text('created', lang)} {new Date(mission.created_at).toLocaleString()}
          </p>
        </div>
        <StatusBadge status={mission.status} />
      </div>
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-400">{text('progress', lang)}</span>
            <span className="text-gray-300">{summary.completed}/{summary.total} {text('features', lang)} ({pct}%)</span>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-2.5">
            <div
              className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <div className="flex gap-3 text-xs">
          {summary.in_progress > 0 && (
            <span className="text-blue-400">{summary.in_progress} {text('running', lang)}</span>
          )}
          {summary.failed > 0 && (
            <span className="text-red-400">{summary.failed} {text('failed', lang)}</span>
          )}
          {summary.blocked > 0 && (
            <span className="text-orange-400">{summary.blocked} {text('blocked', lang)}</span>
          )}
        </div>
      </div>
    </div>
  )
}
