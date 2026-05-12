import { useLang } from '../hooks/useLang'
import { statusLabel } from '../i18n'

interface Props {
  status: string
  pulse?: boolean
}

const colors: Record<string, string> = {
  completed: 'bg-emerald-500',
  pass: 'bg-emerald-500',
  in_progress: 'bg-blue-500',
  running: 'bg-blue-500',
  planning: 'bg-blue-500',
  pending: 'bg-gray-500',
  created: 'bg-gray-500',
  planned: 'bg-gray-500',
  approved: 'bg-yellow-500',
  failed: 'bg-red-500',
  fail: 'bg-red-500',
  blocked: 'bg-orange-500',
  partial: 'bg-yellow-500',
}

export default function StatusBadge({ status, pulse }: Props) {
  const { lang } = useLang()
  const bg = colors[status] ?? 'bg-gray-500'
  const anim = pulse || status === 'in_progress' || status === 'running'
    ? 'animate-pulse' : ''

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium
      ${bg} ${anim} text-white`}>
      <span className="w-1.5 h-1.5 rounded-full bg-white/80" />
      {statusLabel(status, lang)}
    </span>
  )
}
