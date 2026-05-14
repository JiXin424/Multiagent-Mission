import { useState } from 'react'
import type { Lang } from '../types'

interface Props {
  lang: Lang
}

export default function LaunchView({ lang }: Props) {
  const [goal, setGoal] = useState('')
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleTestEvents = async () => {
    try {
      await fetch('/api/control/test-events', { method: 'POST' })
    } catch {}
  }

  const handleLaunch = async () => {
    if (!goal.trim() || launching) return
    setLaunching(true)
    setError(null)
    try {
      const r = await fetch('/api/control/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: goal.trim(), auto_approve: true }),
      })
      if (!r.ok) {
        const d = await r.json()
        setError(d.detail || 'Failed to start mission')
        setLaunching(false)
      } else {
        // Mission started — wait for WebSocket to push state, or poll
        const poll = setInterval(async () => {
          try {
            const mr = await fetch('/api/mission')
            if (mr.ok) {
              clearInterval(poll)
              setLaunching(false)
            }
          } catch {}
        }, 1000)
        // Safety timeout
        setTimeout(() => { clearInterval(poll); setLaunching(false) }, 30000)
      }
    } catch {
      setError('Network error')
      setLaunching(false)
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center max-w-lg animate-slide-up">
        {/* Logo mark */}
        <div className="relative mx-auto mb-10 w-20 h-20">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center animate-glow-pulse"
              style={{ background: 'rgba(var(--blue-rgb), 0.08)' }}>
              <span className="text-2xl" style={{ color: 'var(--blue)' }}>◇</span>
            </div>
          </div>
          <svg className="absolute inset-0 w-20 h-20 animate-[hexSpin_12s_linear_infinite]" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(var(--blue-rgb), 0.08)" strokeWidth="0.5" strokeDasharray="3 5" />
            <circle cx="40" cy="4" r="1.5" fill="var(--blue)" opacity="0.5" />
          </svg>
        </div>

        <h1 style={{ fontFamily: 'var(--font-display)' }}
          className="text-3xl font-bold tracking-tight mb-2">
          <span style={{ color: 'var(--text-primary)' }}>Mission</span>
          <span style={{ color: 'var(--text-dim)' }}> Control</span>
        </h1>
        <p className="text-sm mb-10" style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-body)' }}>
          {lang === 'zh' ? '多智能体协作编排系统' : 'Multi-Agent Orchestration System'}
        </p>

        {/* Goal input */}
        <div className="glass p-1 mb-4" style={{ maxWidth: 500, margin: '0 auto 16px auto' }}>
          <div className="flex items-stretch">
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLaunch()}
              placeholder={lang === 'zh' ? '描述你的 Mission 目标...' : 'Describe your mission goal...'}
              disabled={launching}
              className="flex-1 bg-transparent px-5 py-3.5 text-sm placeholder:text-[var(--text-dim)] focus:outline-none"
              style={{ fontFamily: 'var(--font-body)', color: 'var(--text-primary)' }}
            />
            <button
              onClick={handleLaunch}
              disabled={launching || !goal.trim()}
              className="btn-cyber primary m-1 whitespace-nowrap"
              style={{ opacity: launching || !goal.trim() ? 0.4 : 1 }}
            >
              {launching
                ? (lang === 'zh' ? '启动中...' : 'Launching...')
                : (lang === 'zh' ? '启动 Mission' : 'Launch Mission')
              }
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs mt-2" style={{ color: 'var(--red)' }}>{error}</p>
        )}

        {/* Quick examples */}
        <div className="flex flex-wrap justify-center gap-2 mt-8">
          {[
            lang === 'zh' ? '构建用户认证模块' : 'Build an auth module',
            lang === 'zh' ? '实现 REST API' : 'Implement a REST API',
            lang === 'zh' ? '编写 CLI 工具' : 'Write a CLI tool',
          ].map((example) => (
            <button key={example} onClick={() => setGoal(example)}
              className="text-[10px] px-4 py-1.5 rounded-lg border transition-all duration-200"
              style={{ fontFamily: 'var(--font-mono)', borderColor: 'rgba(255,255,255,0.06)', color: 'var(--text-dim)' }}>
              {example}
            </button>
          ))}
          <button onClick={handleTestEvents}
            className="text-[10px] px-4 py-1.5 rounded-lg border transition-all duration-200"
            style={{ fontFamily: 'var(--font-mono)', borderColor: 'rgba(var(--purple-rgb), 0.12)', color: 'rgba(var(--purple-rgb), 0.5)' }}>
            {lang === 'zh' ? '⚡ 测试事件流' : '⚡ Test Events'}
          </button>
        </div>

      </div>
    </div>
  )
}
