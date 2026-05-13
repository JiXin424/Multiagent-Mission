import type { FeatureDetail } from '../types'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'
import StatusBadge from './StatusBadge'

interface Props {
  detail: FeatureDetail | null
}

export default function DetailPanel({ detail }: Props) {
  const { lang } = useLang()

  return (
    <div className="w-72 shrink-0 border-l flex flex-col overflow-hidden"
      style={{ borderColor: 'var(--glass-border)', background: 'rgba(2, 6, 23, 0.5)' }}>
      <div className="px-5 py-3 border-b shrink-0" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
        <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', fontSize: '10px', letterSpacing: '1.5px', fontWeight: 500 }}
          className="uppercase">
          {text('feature_detail', lang)}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {!detail ? (
          <div className="h-full flex items-center justify-center">
            <span className="text-[11px]" style={{ color: 'var(--text-dim)' }}>Select a feature</span>
          </div>
        ) : (
          <div className="animate-fade-in space-y-5">
            {/* Feature info */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-base font-bold" style={{ fontFamily: 'var(--font-mono)', color: 'var(--blue)' }}>
                  {detail.feature.id}
                </span>
                <StatusBadge status={detail.feature.status} />
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-dim)' }}>
                {detail.feature.description}
              </p>
              {detail.feature.depends_on.length > 0 && (
                <p className="text-xs mt-2" style={{ color: 'rgba(148, 163, 184, 0.4)' }}>
                  {text('depends_on', lang)}{detail.feature.depends_on.join(', ')}
                </p>
              )}
            </div>

            <div className="h-px" style={{ background: 'rgba(255,255,255,0.04)' }} />

            {/* Assertions */}
            {detail.validation && (
              <div>
                <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', fontSize: '9px', letterSpacing: '1.5px', fontWeight: 500 }}
                  className="uppercase block mb-2.5">
                  {text('assertions', lang)}
                </span>
                <div className="space-y-1.5">
                  {detail.validation.assertion_results.map((a, i) => (
                    <div key={a.id} className="flex items-start gap-2 py-1 animate-slide-up"
                      style={{ animationDelay: `${i * 50}ms` }}>
                      <span style={{ color: a.status === 'pass' ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>
                        {a.status === 'pass' ? '✓' : '✗'}
                      </span>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono block" style={{ color: 'var(--text-dim)' }}>{a.id}</span>
                        <p className="text-xs leading-relaxed" style={{ color: 'rgba(148, 163, 184, 0.6)' }}>{a.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-xs font-mono" style={{ color: 'var(--text-dim)' }}>
                    {text('pass_rate', lang)}{(detail.validation.pass_rate * 100).toFixed(0)}%
                  </span>
                  <StatusBadge status={detail.validation.verdict} />
                </div>
              </div>
            )}

            {/* Handoff */}
            {detail.handoff && (
              <>
                <div className="h-px" style={{ background: 'rgba(255,255,255,0.04)' }} />
                <div>
                  <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', fontSize: '9px', letterSpacing: '1.5px', fontWeight: 500 }}
                    className="uppercase block mb-2.5">
                    {text('handoff_report', lang)}
                  </span>
                  <div className="space-y-2">
                    <div className="text-[11px]">
                      <span style={{ color: 'var(--text-dim)' }}>{text('worker', lang)}</span>
                      <span className="ml-1.5" style={{ color: 'rgba(148, 163, 184, 0.5)' }}>{detail.handoff.worker_id}</span>
                    </div>
                    {detail.handoff.implemented.map((s, i) => (
                      <div key={i} className="text-[11px] pl-3"
                        style={{ color: 'rgba(148, 163, 184, 0.4)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
                        {s}
                      </div>
                    ))}
                    {detail.handoff.files_changed.length > 0 && (
                      <div className="text-[10px] font-mono mt-1" style={{ color: 'rgba(148, 163, 184, 0.25)' }}>
                        {detail.handoff.files_changed.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Fix suggestions */}
            {detail.validation && detail.validation.fix_suggestions.length > 0 && (
              <>
                <div className="h-px" style={{ background: 'rgba(255,255,255,0.04)' }} />
                <div>
                  <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', fontSize: '9px', letterSpacing: '1.5px', fontWeight: 500 }}
                    className="uppercase block mb-2.5">
                    {text('fix_suggestions', lang)}
                  </span>
                  <div className="space-y-1.5">
                    {detail.validation.fix_suggestions.map((s: any, i: number) => (
                      <div key={i} className="text-[11px] pl-3"
                        style={{ color: 'rgba(var(--red-rgb), 0.5)', borderLeft: '1px solid rgba(var(--red-rgb), 0.1)' }}>
                        {typeof s === 'string' ? s : `${s.assertion || ''}: ${s.suggestion || JSON.stringify(s)}`}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
