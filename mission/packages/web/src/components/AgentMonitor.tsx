import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import type { AgentInfo } from '../types'

interface Props {
  agent: AgentInfo
  colorScheme: 'blue' | 'green' | 'purple'
  icon: string
  featureTitle?: string | null
  skills?: string[]
  mcpServers?: Record<string, any>
}

const themes = {
  blue: {
    accent: 'var(--blue)',
    accentVar: '--blue',
    accentRgb: 'var(--blue-rgb)',
    rgbRaw: '59, 130, 246',
    label: 'ORCHESTRATOR',
    gradient: ['#3B82F6', '#60A5FA'],
    activity: ['Planning mission structure', 'Decomposing requirements', 'Writing validation contract', 'Analyzing goal'],
  },
  green: {
    accent: 'var(--green)',
    accentVar: '--green',
    accentRgb: 'var(--green-rgb)',
    rgbRaw: '34, 197, 94',
    label: 'WORKER',
    gradient: ['#22C55E', '#4ADE80'],
    activity: ['Implementing feature', 'Writing code and tests', 'Running linter', 'Committing changes'],
  },
  purple: {
    accent: 'var(--purple)',
    accentVar: '--purple',
    accentRgb: 'var(--purple-rgb)',
    rgbRaw: '168, 85, 247',
    label: 'VALIDATOR',
    gradient: ['#A855F7', '#C084FC'],
    activity: ['Checking assertions', 'Running test suite', 'Reviewing code quality', 'Writing validation report'],
  },
}

// --- JSON syntax highlighter ---
function tryParseJson(text: string): object | null {
  const trimmed = text.trim()
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed)
    } catch { return null }
  }
  return null
}

function renderJsonLines(obj: object, indent: number = 0): React.ReactNode[] {
  const lines: React.ReactNode[] = []
  const padInner = '  '.repeat(indent + 1)

  if (Array.isArray(obj)) {
    obj.forEach((item, i) => {
      if (typeof item === 'object' && item !== null) {
        lines.push(
          <span key={`arr-${i}`} style={{ color: 'var(--text-dim)' }}>{padInner}</span>,
          ...renderJsonLines(item, indent + 1),
          <br key={`br-arr-${i}`} />
        )
      } else {
        lines.push(
          <span key={`arr-${i}`}>
            <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
            <span style={{ color: valueColor(item) }}>{formatValue(item)}</span>
          </span>,
          <br key={`br-arr-${i}`} />
        )
      }
    })
    return lines
  }

  const entries = Object.entries(obj)
  entries.forEach(([key, val], i) => {
    const isLast = i === entries.length - 1
    const comma = isLast ? '' : ','

    if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      lines.push(
        <span key={`${key}-open`}>
          <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
          <span style={{ color: '#93C5FD' }}>{key}</span>
          <span style={{ color: 'var(--text-dim)' }}>{': {'}</span>
        </span>,
        <br key={`br-${key}-open`} />
      )
      lines.push(...renderJsonLines(val, indent + 1))
      lines.push(
        <span key={`${key}-close`}>
          <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
          <span style={{ color: 'var(--text-dim)' }}>{'}'}{comma}</span>
        </span>,
        <br key={`br-${key}-close`} />
      )
    } else if (Array.isArray(val)) {
      lines.push(
        <span key={`${key}-open`}>
          <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
          <span style={{ color: '#93C5FD' }}>{key}</span>
          <span style={{ color: 'var(--text-dim)' }}>{': ['}</span>
        </span>,
        <br key={`br-${key}-aopen`} />
      )
      val.forEach((item, j) => {
        const isLastA = j === val.length - 1
        if (typeof item === 'object' && item !== null) {
          lines.push(
            <span key={`${key}-${j}-open`}>
              <span style={{ color: 'var(--text-dim)' }}>{'  '.repeat(indent + 2)}</span>
              <span style={{ color: 'var(--text-dim)' }}>{'{'}</span>
            </span>,
            <br key={`br-${key}-${j}-open`} />
          )
          lines.push(...renderJsonLines(item, indent + 2))
          lines.push(
            <span key={`${key}-${j}-close`}>
              <span style={{ color: 'var(--text-dim)' }}>{'  '.repeat(indent + 2)}</span>
              <span style={{ color: 'var(--text-dim)' }}>{'}'}{isLastA ? '' : ','}</span>
            </span>,
            <br key={`br-${key}-${j}-close`} />
          )
        } else {
          lines.push(
            <span key={`${key}-${j}`}>
              <span style={{ color: 'var(--text-dim)' }}>{'  '.repeat(indent + 2)}</span>
              <span style={{ color: valueColor(item) }}>{formatValue(item)}{isLastA ? '' : ','}</span>
            </span>,
            <br key={`br-${key}-${j}`} />
          )
        }
      })
      lines.push(
        <span key={`${key}-aclose`}>
          <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
          <span style={{ color: 'var(--text-dim)' }}>{']'}{comma}</span>
        </span>,
        <br key={`br-${key}-aclose`} />
      )
    } else {
      lines.push(
        <span key={key}>
          <span style={{ color: 'var(--text-dim)' }}>{padInner}</span>
          <span style={{ color: '#93C5FD' }}>{key}</span>
          <span style={{ color: 'var(--text-dim)' }}>{': '}</span>
          <span style={{ color: valueColor(val) }}>{formatValue(val)}</span>
          <span style={{ color: 'var(--text-dim)' }}>{comma}</span>
        </span>,
        <br key={`br-${key}`} />
      )
    }
  })
  return lines
}

function valueColor(val: any): string {
  if (typeof val === 'string') return '#86EFAC'
  if (typeof val === 'number') return '#FDE68A'
  if (typeof val === 'boolean') return '#C4B5FD'
  if (val === null) return 'var(--text-dim)'
  return 'var(--text-secondary)'
}

function formatValue(val: any): string {
  if (typeof val === 'string') return `"${val}"`
  if (val === null) return 'null'
  return String(val)
}

// --- Background waveform (fills parent) ---
function WaveformBg({ color, active }: { color: string[]; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef(0)
  const phaseRef = useRef(0)

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const w = rect.width
    const h = rect.height
    const mid = h * 0.55

    ctx.clearRect(0, 0, w, h)
    const amplitude = active ? 14 : 3
    const speed = active ? 0.06 : 0.02
    phaseRef.current += speed

    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, color[0])
    grad.addColorStop(1, color[1])

    ctx.beginPath()
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.5
    ctx.globalAlpha = active ? 0.3 : 0.08
    for (let x = 0; x < w; x++) {
      const y = mid + Math.sin((x / w) * Math.PI * 4 + phaseRef.current) * amplitude
        + Math.sin((x / w) * Math.PI * 7 + phaseRef.current * 1.3) * (amplitude * 0.3)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    ctx.beginPath()
    ctx.globalAlpha = active ? 0.12 : 0.04
    for (let x = 0; x < w; x++) {
      const y = mid + Math.sin((x / w) * Math.PI * 3 + phaseRef.current * 0.7 + 1) * (amplitude * 0.8)
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    frameRef.current = requestAnimationFrame(draw)
  }, [color, active])

  useEffect(() => {
    frameRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frameRef.current)
  }, [draw])

  return (
    <canvas ref={canvasRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
  )
}

// --- Terminal line ---
function TerminalLine({ text, type, timestamp, theme }: {
  text: string; type: string; timestamp: number; theme: typeof themes.blue
}) {
  const parsed = type === 'stdout' ? tryParseJson(text) : null

  return (
    <div className="terminal-line" style={type === 'system' ? { color: `var(${theme.accentVar})`, opacity: 0.7 } : undefined}>
      <span className="inline-block w-14 text-right mr-2 select-none shrink-0"
        style={{ color: 'var(--text-dim)', fontSize: '9px', opacity: 0.6 }}>
        {formatTime(timestamp)}
      </span>
      {type === 'stderr' ? (
        <span style={{ color: 'rgba(var(--red-rgb), 0.65)' }}>{text}</span>
      ) : parsed ? (
        <span>
          <span style={{ color: 'var(--text-dim)' }}>{'{'}</span>
          <br />
          {renderJsonLines(parsed, 0)}
          <span style={{ color: 'var(--text-dim)' }}>{'  }'}</span>
        </span>
      ) : (
        <span style={{ color: type === 'stdout' ? 'rgba(203, 213, 225, 0.6)' : undefined }}>{text}</span>
      )}
    </div>
  )
}

// --- Running indicator (Claude Code style) ---
function RunningIndicator({ theme, agent, elapsed }: {
  theme: typeof themes.blue; agent: AgentInfo; elapsed: number
}) {
  const [activityIdx, setActivityIdx] = useState(0)

  useEffect(() => {
    const t = setInterval(() => {
      setActivityIdx(prev => (prev + 1) % theme.activity.length)
    }, 4000)
    return () => clearInterval(t)
  }, [theme.activity.length])

  const lines = agent.lines.length
  const chars = useMemo(() => agent.lines.reduce((sum, l) => sum + l.text.length, 0), [agent.lines])
  const tokens = Math.round(chars / 4)

  const mins = Math.floor(elapsed / 60)
  const secs = Math.floor(elapsed % 60)
  const timeStr = mins > 0 ? `${mins}m ${secs.toString().padStart(2, '0')}s` : `${secs}s`

  const throughput = elapsed > 0 ? (tokens / elapsed).toFixed(1) : '0'

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-5 py-8 relative z-10">
      {/* Animated dots */}
      <div className="running-dots flex gap-1.5">
        <span style={{ background: theme.accent }} />
        <span style={{ background: theme.accent }} />
        <span style={{ background: theme.accent }} />
      </div>

      {/* Thinking text */}
      <div className="text-center">
        <p className="text-sm thinking-text" style={{ color: theme.accent, fontFamily: 'var(--font-body)' }}>
          {theme.activity[activityIdx]}…
        </p>
      </div>

      {/* Stats line */}
      <div className="flex items-center gap-3 text-[11px]" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
        <span>{timeStr}</span>
        <span style={{ opacity: 0.3 }}>·</span>
        <span>↓ {(tokens / 1000).toFixed(1)}k tokens</span>
        <span style={{ opacity: 0.3 }}>·</span>
        <span>{throughput} tok/s</span>
      </div>

      {/* Mini progress hint */}
      <div className="flex items-center gap-2 text-[10px]" style={{ color: 'var(--text-dim)', opacity: 0.5 }}>
        <span>{lines} lines</span>
      </div>
    </div>
  )
}

// --- Main component ---
export default function AgentMonitor({ agent, colorScheme, icon, featureTitle, skills, mcpServers }: Props) {
  const termRef = useRef<HTMLDivElement>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [showConfig, setShowConfig] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const theme = themes[colorScheme]
  const isRunning = agent.status === 'running'
  const mcpNames = mcpServers ? Object.keys(mcpServers) : []

  // Elapsed timer
  useEffect(() => {
    if (!isRunning) { setElapsed(0); return }
    const start = Date.now()
    const t = setInterval(() => setElapsed((Date.now() - start) / 1000), 100)
    return () => clearInterval(t)
  }, [isRunning])

  // Auto-scroll terminal
  useEffect(() => {
    if (termRef.current) {
      termRef.current.scrollTop = termRef.current.scrollHeight
    }
  }, [agent.lines])

  return (
    <div className={`glass agent-panel flex flex-col min-h-0 overflow-hidden transition-all duration-300
      ${isRunning ? 'panel-active' : ''}`}
      style={{ '--panel-accent-rgb': theme.rgbRaw } as React.CSSProperties}>

      {/* === Slim header: icon + label (left) · status (right) === */}
      <div className="px-4 py-2.5 border-b shrink-0 flex items-center justify-between"
        style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
        <div className="flex items-center gap-2.5">
          <div className="hex-icon" style={{
            background: `rgba(${theme.accentRgb}, 0.08)`,
            color: theme.accent,
          }}>
            {icon}
          </div>
          <div>
            <span style={{ fontFamily: 'var(--font-display)', color: theme.accent, fontSize: '11px', letterSpacing: '1.5px', fontWeight: 600 }}
              className="uppercase block leading-tight">
              {theme.label}
            </span>
            {agent.featureId && (
              <span className="text-[10px] leading-tight" style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                {agent.featureId}{featureTitle ? ` · ${featureTitle}` : ''}
              </span>
            )}
          </div>
        </div>
        <StatusIndicator status={agent.status} color={theme.accent} />
      </div>

      {/* === Content area with waveform background === */}
      <div className="flex-1 relative min-h-0 flex flex-col overflow-hidden">
        {/* Waveform as ambient background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <WaveformBg color={theme.gradient} active={isRunning} />
        </div>

        {showDetail ? (
          /* Terminal detail view */
          <div ref={termRef}
            className="terminal-scroll flex-1 overflow-y-auto px-4 py-3 terminal relative z-10"
            style={{ background: 'rgba(17, 24, 39, 0.92)' }}>
            <div className="space-y-0.5">
              {agent.lines.map((line, i) => (
                <TerminalLine key={i} text={line.text} type={line.type} timestamp={line.timestamp} theme={theme} />
              ))}
              {isRunning && <span className="cursor-blink" style={{ background: theme.accent }} />}
            </div>
          </div>
        ) : isRunning ? (
          <RunningIndicator theme={theme} agent={agent} elapsed={elapsed} />
        ) : agent.status === 'success' || agent.status === 'error' ? (
          /* Done state */
          <div className="flex-1 flex flex-col items-center justify-center gap-2 py-6 relative z-10">
            <div className="status-dot"
              style={{ background: agent.status === 'error' ? 'var(--red)' : 'var(--green)', width: 8, height: 8 }} />
            <span className="text-xs" style={{ color: agent.status === 'error' ? 'var(--red)' : 'var(--green)', fontFamily: 'var(--font-display)', letterSpacing: '1px' }}>
              {agent.status === 'error' ? 'FAILED' : 'COMPLETED'}
            </span>
            {agent.lines.length > 0 && (
              <button onClick={() => setShowDetail(true)} className="detail-toggle mt-2">
                ▽ View output
              </button>
            )}
          </div>
        ) : (
          /* Idle state */
          <div className="flex-1 flex items-center justify-center relative z-10">
            <span className="text-[11px]" style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              Waiting for assignment…
            </span>
          </div>
        )}
      </div>

      {/* === Config panel (collapsible) === */}
      {showConfig && (
        <div className="px-4 py-3 border-t shrink-0 animate-slide-up"
          style={{ borderColor: 'rgba(255,255,255,0.03)', background: 'rgba(0,0,0,0.15)' }}>
          <div className="mb-2">
            <span className="text-[9px] uppercase tracking-widest block mb-1.5"
              style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', letterSpacing: '1.5px' }}>
              Skills
            </span>
            <div className="flex flex-wrap gap-1">
              {skills && skills.length > 0 ? skills.map((s, i) => (
                <span key={i} className="skill-tag animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                  {typeof s === 'string' ? s : (s as any).name || String(s)}
                </span>
              )) : (
                <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>—</span>
              )}
            </div>
          </div>
          <div>
            <span className="text-[9px] uppercase tracking-widest block mb-1.5"
              style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', letterSpacing: '1.5px' }}>
              MCP Servers
            </span>
            <div className="flex flex-wrap gap-1">
              {mcpNames.length > 0 ? mcpNames.map((name, i) => (
                <span key={i} className="skill-tag mcp-tag animate-fade-in" style={{ animationDelay: `${i * 60 + 200}ms` }}>
                  {name}
                </span>
              )) : (
                <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>—</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* === Bottom action bar === */}
      <div className="px-3 py-2 border-t shrink-0 flex items-center justify-between"
        style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
        <div>
          {agent.lines.length > 0 && (
            <button onClick={() => setShowDetail(!showDetail)}
              className="detail-toggle">
              {showDetail ? '△ Hide' : '▽ Details'}
              <span style={{ fontSize: '9px', opacity: 0.5 }}>{agent.lines.length}</span>
            </button>
          )}
        </div>
        <button onClick={() => setShowConfig(!showConfig)}
          className="detail-toggle">
          CFG {showConfig ? '▲' : '▼'}
        </button>
      </div>
    </div>
  )
}

function StatusIndicator({ status, color }: { status: AgentInfo['status']; color: string }) {
  const statusMap: Record<string, { label: string; pulse: boolean }> = {
    idle: { label: 'IDLE', pulse: false },
    running: { label: 'LIVE', pulse: true },
    success: { label: 'DONE', pulse: false },
    error: { label: 'FAIL', pulse: false },
  }
  const info = statusMap[status] || statusMap.idle

  return (
    <div className="flex items-center gap-1.5">
      <div className={`status-dot ${info.pulse ? 'animate-soft-pulse' : ''}`}
        style={{ background: status === 'idle' ? 'var(--text-dim)' : status === 'error' ? 'var(--red)' : color }} />
      <span style={{ fontFamily: 'var(--font-display)', color: status === 'running' ? color : 'var(--text-dim)', fontSize: '9px', letterSpacing: '1px', fontWeight: 500 }}>
        {info.label}
      </span>
    </div>
  )
}

function formatTime(ts: number): string {
  const d = new Date(ts * 1000)
  return d.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
