import { useLang } from '../hooks/useLang'
import { statusLabel } from '../i18n'

interface Props {
  status: string
  pulse?: boolean
}

const statusStyles: Record<string, { bg: string; color: string; border: string }> = {
  completed: { bg: 'rgba(var(--green-rgb), 0.06)', color: 'var(--green)', border: 'rgba(var(--green-rgb), 0.12)' },
  pass: { bg: 'rgba(var(--green-rgb), 0.06)', color: 'var(--green)', border: 'rgba(var(--green-rgb), 0.12)' },
  in_progress: { bg: 'rgba(var(--blue-rgb), 0.06)', color: 'var(--blue)', border: 'rgba(var(--blue-rgb), 0.12)' },
  running: { bg: 'rgba(var(--blue-rgb), 0.06)', color: 'var(--blue)', border: 'rgba(var(--blue-rgb), 0.12)' },
  planning: { bg: 'rgba(var(--blue-rgb), 0.04)', color: 'var(--blue)', border: 'rgba(var(--blue-rgb), 0.08)' },
  pending: { bg: 'rgba(255,255,255,0.02)', color: 'var(--text-dim)', border: 'rgba(255,255,255,0.06)' },
  created: { bg: 'rgba(255,255,255,0.02)', color: 'var(--text-dim)', border: 'rgba(255,255,255,0.06)' },
  planned: { bg: 'rgba(255,255,255,0.02)', color: 'var(--text-dim)', border: 'rgba(255,255,255,0.06)' },
  approved: { bg: 'rgba(var(--purple-rgb), 0.06)', color: 'var(--purple)', border: 'rgba(var(--purple-rgb), 0.12)' },
  failed: { bg: 'rgba(var(--red-rgb), 0.06)', color: 'var(--red)', border: 'rgba(var(--red-rgb), 0.12)' },
  fail: { bg: 'rgba(var(--red-rgb), 0.06)', color: 'var(--red)', border: 'rgba(var(--red-rgb), 0.12)' },
  blocked: { bg: 'rgba(var(--orange-rgb), 0.06)', color: 'var(--orange)', border: 'rgba(var(--orange-rgb), 0.12)' },
  partial: { bg: 'rgba(var(--orange-rgb), 0.06)', color: 'var(--orange)', border: 'rgba(var(--orange-rgb), 0.12)' },
}

export default function StatusBadge({ status, pulse }: Props) {
  const { lang } = useLang()
  const s = statusStyles[status] || statusStyles.pending
  const anim = pulse || status === 'in_progress' || status === 'running' ? 'animate-soft-pulse' : ''

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-lg ${anim}`}
      style={{
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        fontFamily: 'var(--font-mono)',
        fontSize: '9px',
        letterSpacing: '0.5px',
      }}>
      {statusLabel(status, lang)}
    </span>
  )
}
