import { useState } from 'react'
import type { Lang } from '../types'
import Calculator from './Calculator'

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
      }
      // On success, the WebSocket will push state_update and the view will switch
    } catch {
      setError('Network error')
      setLaunching(false)
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center max-w-lg animate-slide-up">
        {/* Central hex icon */}
        <div className="relative mx-auto mb-8 w-24 h-24">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-20 h-20 flex items-center justify-center animate-glow-pulse"
              style={{
                clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                background: 'linear-gradient(135deg, rgba(0,240,255,0.15), rgba(123,97,255,0.15))',
              }}>
              <span className="text-2xl" style={{ color: 'var(--c-accent)' }}>◎</span>
            </div>
          </div>
          {/* Orbiting ring */}
          <svg className="absolute inset-0 w-24 h-24 animate-[hexSpin_12s_linear_infinite]" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r="44" fill="none" stroke="rgba(0,240,255,0.08)" strokeWidth="0.5" strokeDasharray="4 6" />
            <circle cx="48" cy="4" r="2" fill="var(--c-accent)" opacity="0.6" />
          </svg>
        </div>

        <h1 style={{ fontFamily: 'var(--font-display)' }}
          className="text-2xl font-bold tracking-[4px] uppercase mb-2"
        >
          <span style={{ color: 'var(--c-accent)' }}>Mission</span>
          <span style={{ color: 'var(--c-text-dim)' }}> Control</span>
        </h1>
        <p className="text-sm mb-8" style={{ color: 'var(--c-text-dim)', fontFamily: 'var(--font-body)' }}>
          {lang === 'zh' ? '多智能体协作编排系统' : 'Multi-Agent Orchestration System'}
        </p>

        {/* Goal input */}
        <div className="glass p-1 mb-4" style={{ maxWidth: 480, margin: '0 auto 16px auto' }}>
          <div className="flex items-stretch">
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLaunch()}
              placeholder={lang === 'zh' ? '描述你的 Mission 目标...' : 'Describe your mission goal...'}
              disabled={launching}
              className="flex-1 bg-transparent px-4 py-3 text-sm text-[var(--c-text-bright)] placeholder:text-[var(--c-text-dim)] focus:outline-none"
              style={{ fontFamily: 'var(--font-body)' }}
            />
            <button
              onClick={handleLaunch}
              disabled={launching || !goal.trim()}
              className="btn-cyber primary m-1 whitespace-nowrap"
              style={{ opacity: launching || !goal.trim() ? 0.5 : 1 }}
            >
              {launching
                ? (lang === 'zh' ? '启动中...' : 'Launching...')
                : (lang === 'zh' ? '启动 Mission' : 'Launch Mission')
              }
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-400/80 mt-2">{error}</p>
        )}

        <div className="mt-8">
          <Calculator />
        </div>

        {/* Quick examples */}
        <div className="flex flex-wrap justify-center gap-2 mt-6">
          {[
            lang === 'zh' ? '创建计算器模块' : 'Build a calculator module',
            lang === 'zh' ? '实现 REST API' : 'Implement a REST API',
            lang === 'zh' ? '编写 CLI 工具' : 'Write a CLI tool',
          ].map((example) => (
            <button key={example} onClick={() => setGoal(example)}
              className="text-[10px] px-3 py-1.5 rounded border border-[rgba(0,240,255,0.1)] text-[var(--c-text-dim)] hover:text-[var(--c-accent)] hover:border-[rgba(0,240,255,0.25)] transition-colors"
              style={{ fontFamily: 'var(--font-mono)' }}>
              {example}
            </button>
          ))}
          <button onClick={handleTestEvents}
            className="text-[10px] px-3 py-1.5 rounded border border-[rgba(123,97,255,0.2)] text-[rgba(123,97,255,0.7)] hover:text-[var(--c-accent2)] hover:border-[rgba(123,97,255,0.4)] transition-colors"
            style={{ fontFamily: 'var(--font-mono)' }}>
            {lang === 'zh' ? '⚡ 测试事件流' : '⚡ Test Event Flow'}
          </button>
        </div>
      </div>
    </div>
  )
}
