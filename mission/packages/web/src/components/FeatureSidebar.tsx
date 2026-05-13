import type { Feature } from '../types'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'

interface Props {
  features: Feature[]
  selectedId: string | null
  onSelect: (id: string) => void
}

const statusConfig: Record<string, { icon: string; color: string }> = {
  completed: { icon: '✓', color: 'var(--green)' },
  in_progress: { icon: '▶', color: 'var(--blue)' },
  pending: { icon: '○', color: 'var(--text-dim)' },
  failed: { icon: '✗', color: 'var(--red)' },
  blocked: { icon: '!', color: 'var(--orange)' },
}

export default function FeatureSidebar({ features, selectedId, onSelect }: Props) {
  const { lang } = useLang()
  const sorted = [...features].sort((a, b) => a.order - b.order)

  return (
    <div className="w-56 shrink-0 border-r flex flex-col overflow-hidden"
      style={{ borderColor: 'var(--glass-border)', background: 'rgba(2, 6, 23, 0.5)' }}>
      <div className="px-5 py-3 border-b shrink-0" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
        <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', fontSize: '10px', letterSpacing: '1.5px', fontWeight: 500 }}
          className="uppercase">
          {text('feature_timeline', lang)}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {sorted.length === 0 && (
          <div className="px-5 py-8 text-center">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>{text('no_features', lang)}</span>
          </div>
        )}
        {sorted.map((f, i) => {
          const sel = f.id === selectedId
          const cfg = statusConfig[f.status] || statusConfig.pending
          return (
            <button key={f.id} onClick={() => onSelect(f.id)}
              className={`feature-card w-full text-left flex items-center gap-2.5 px-5 py-2.5 transition-all duration-200 animate-slide-up`}
              style={{ animationDelay: `${i * 40}ms` }}>
              <span className="text-xs w-4 text-center" style={{ color: cfg.color, fontFamily: 'var(--font-mono)' }}>
                {cfg.icon}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>{f.id}</span>
                  <span className="text-xs truncate"
                    style={{ color: sel ? 'var(--text-primary)' : 'var(--text-dim)' }}>
                    {f.title}
                  </span>
                </div>
                {f.retry_count > 0 && (
                  <span className="text-[9px]" style={{ color: 'var(--orange)' }}>
                    {text('retry', lang)}{f.retry_count}
                  </span>
                )}
              </div>
              <div className={`status-dot ${f.status === 'in_progress' ? 'animate-soft-pulse' : ''}`}
                style={{ background: cfg.color }} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
