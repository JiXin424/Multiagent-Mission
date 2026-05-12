import type { Feature } from '../types'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'
import StatusBadge from './StatusBadge'

interface Props {
  features: Feature[]
  selectedId: string | null
  onSelect: (id: string) => void
}

const icons: Record<string, string> = {
  completed: '✓',
  in_progress: '▶',
  pending: '○',
  failed: '✗',
  blocked: '!',
  skipped: '—',
}

export default function FeatureTimeline({ features, selectedId, onSelect }: Props) {
  const { lang } = useLang()
  const sorted = [...features].sort((a, b) => a.order - b.order)

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
      <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-3">
        {text('feature_timeline', lang)}
      </h2>
      <div className="space-y-2">
        {sorted.length === 0 && (
          <p className="text-gray-500 text-sm py-4 text-center">{text('no_features', lang)}</p>
        )}
        {sorted.map((f) => {
          const sel = f.id === selectedId
          return (
            <button
              key={f.id}
              onClick={() => onSelect(f.id)}
              className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors
                ${sel ? 'bg-gray-800 ring-1 ring-blue-500/50' : 'hover:bg-gray-800/50'}`}
            >
              <span className={`text-lg w-6 text-center
                ${f.status === 'completed' ? 'text-emerald-400' :
                  f.status === 'in_progress' ? 'text-blue-400' :
                  f.status === 'failed' ? 'text-red-400' :
                  f.status === 'blocked' ? 'text-orange-400' : 'text-gray-500'}`}>
                {icons[f.status] ?? '?'}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">{f.id}</span>
                  <span className="text-sm text-gray-300 truncate">{f.title}</span>
                </div>
                {f.retry_count > 0 && (
                  <span className="text-xs text-orange-400">{text('retry', lang)}{f.retry_count}</span>
                )}
              </div>
              <StatusBadge status={f.status} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
