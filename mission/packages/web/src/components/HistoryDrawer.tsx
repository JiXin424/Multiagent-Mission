import { useState, useEffect } from 'react'
import type { Lang } from '../types'

interface Props {
  lang: Lang
  onClose: () => void
}

interface HistoryMission {
  id: string
  goal: string
  status: string
  created_at: string
  features: any[]
}

export default function HistoryDrawer({ lang, onClose }: Props) {
  const [missions, setMissions] = useState<HistoryMission[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/history').then(r => r.ok ? r.json() : { missions: [] }).then(d => setMissions(d.missions || [])).catch(() => {})
  }, [])

  const statusColors: Record<string, string> = {
    completed: 'var(--green)',
    partial: 'var(--orange)',
    failed: 'var(--red)',
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
      <div className="relative w-[400px] h-full border-l animate-slide-up"
        style={{ borderColor: 'var(--glass-border)', background: 'rgba(2, 6, 23, 0.9)', backdropFilter: 'blur(24px)' }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-3.5 border-b" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
          <span style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)', fontSize: '11px', letterSpacing: '1.5px', fontWeight: 600 }}
            className="uppercase">
            Mission History
          </span>
          <button onClick={onClose} className="text-xs transition-colors" style={{ color: 'var(--text-dim)' }}>✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3" style={{ maxHeight: 'calc(100vh - 56px)' }}>
          {missions.length === 0 && (
            <div className="text-center py-16">
              <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
                {lang === 'zh' ? '暂无历史任务' : 'No past missions'}
              </span>
            </div>
          )}
          {missions.map((m) => {
            const isExpanded = expanded === m.id
            const completed = m.features?.filter((f: any) => f.status === 'completed').length || 0
            const total = m.features?.length || 0
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0

            return (
              <div key={m.id} className="glass-inner p-4 cursor-pointer glass-hover"
                onClick={() => setExpanded(isExpanded ? null : m.id)}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>{m.id}</span>
                  <span className="text-[10px] uppercase font-medium" style={{
                    fontFamily: 'var(--font-display)',
                    color: statusColors[m.status] || 'var(--text-dim)',
                    letterSpacing: '1px',
                  }}>
                    {m.status}
                  </span>
                </div>
                <p className="text-xs mb-3 leading-relaxed" style={{ color: 'rgba(148, 163, 184, 0.6)' }}>
                  {m.goal}
                </p>
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <div className="h-full rounded-full transition-all duration-500" style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${statusColors[m.status] || 'var(--blue)'}, var(--purple))`,
                    }} />
                  </div>
                  <span className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>
                    {completed}/{total}
                  </span>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-3 border-t space-y-2 animate-slide-up" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                    <span className="text-[9px] uppercase tracking-widest block mb-2"
                      style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', letterSpacing: '1.5px' }}>
                      Features
                    </span>
                    {m.features?.map((f: any) => (
                      <div key={f.id} className="flex items-center gap-2.5 py-1">
                        <div className="status-dot" style={{
                          background: f.status === 'completed' ? 'var(--green)' :
                            f.status === 'failed' ? 'var(--red)' :
                            f.status === 'blocked' ? 'var(--orange)' : 'var(--text-dim)'
                        }} />
                        <span className="text-[10px] font-mono" style={{ color: 'var(--text-dim)' }}>{f.id}</span>
                        <span className="text-[11px] flex-1 truncate" style={{ color: 'rgba(148, 163, 184, 0.4)' }}>{f.title}</span>
                      </div>
                    ))}
                    <div className="text-[10px] mt-2" style={{ color: 'rgba(148, 163, 184, 0.2)' }}>
                      {new Date(m.created_at).toLocaleString()}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
