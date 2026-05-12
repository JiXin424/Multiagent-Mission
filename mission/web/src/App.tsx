import { useState, useEffect, useCallback } from 'react'
import type { Feature, FeatureDetail, Lang, AgentInfo } from './types'
import { useWebSocket } from './hooks/useWebSocket'
import { LangContext } from './hooks/useLang'
import { text } from './i18n'
import AgentMonitor from './components/AgentMonitor'
import DataFlowPipeline from './components/DataFlowPipeline'
import FeatureSidebar from './components/FeatureSidebar'
import DetailPanel from './components/DetailPanel'
import LaunchView from './components/LaunchView'
import Calculator from './components/Calculator'

const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`

export default function App() {
  const { state, connected, agents, resetAll } = useWebSocket(wsUrl)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<FeatureDetail | null>(null)
  const [agentConfig, setAgentConfig] = useState<any>(null)
  const [lang, setLang] = useState<Lang>(() => {
    return (localStorage.getItem('lang') as Lang) || 'zh'
  })

  const handleSetLang = useCallback((l: Lang) => {
    setLang(l)
    localStorage.setItem('lang', l)
  }, [])

  useEffect(() => {
    fetch('/api/agent-config').then(r => r.ok ? r.json() : null).then(setAgentConfig).catch(() => {})
  }, [])

  const loadDetail = useCallback(async (id: string) => {
    try {
      const r = await fetch(`/api/features/${id}`)
      if (r.ok) setDetail(await r.json())
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (selectedId) loadDetail(selectedId)
  }, [selectedId, state?.features?.length, loadDetail, state?.summary?.completed])

  useEffect(() => {
    if (state?.features?.length && !selectedId) {
      const running = state.features.find((f: Feature) => f.status === 'in_progress')
      setSelectedId(running?.id ?? state.features[0]?.id ?? null)
    }
  }, [state?.features, selectedId])

  const activeRole = getActiveRole(agents)
  const selectedFeature = state?.features?.find((f: Feature) => f.id === selectedId)

  return (
    <LangContext.Provider value={{ lang, setLang: handleSetLang }}>
      <div className="h-screen flex flex-col overflow-hidden relative">
        <div className="bg-grid" />

        <div className="relative z-10 h-full flex flex-col">
          {/* Top navigation */}
          <TopBar
            mission={state?.mission}
            summary={state?.summary}
            connected={connected}
            lang={lang}
            onLangChange={handleSetLang}
            onReset={resetAll}
          />

          {!state?.mission ? (
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {/* Left — Launch input + Calculator */}
              <div className="flex-1 flex flex-col gap-4 p-3 overflow-y-auto">
                <LaunchView lang={lang} />
                <Calculator />
              </div>

              {/* Right — Agent monitors (always visible) */}
              <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-3 gap-3">
                {/* Data flow pipeline */}
                <DataFlowPipeline agents={agents} activeRole={activeRole} agentConfig={agentConfig} />

                {/* Three agent panels */}
                <div className="flex-1 grid grid-cols-3 gap-3 min-h-0">
                  <AgentMonitor
                    agent={agents.orchestrator}
                    colorScheme="cyan"
                    icon="◇"
                    featureTitle={null}
                    skills={agentConfig?.roles?.orchestrator?.skills}
                    mcpServers={agentConfig?.roles?.orchestrator?.mcp_servers}
                  />
                  <AgentMonitor
                    agent={agents.worker}
                    colorScheme="green"
                    icon="◈"
                    featureTitle={selectedFeature?.title}
                    skills={agentConfig?.roles?.worker?.skills}
                    mcpServers={agentConfig?.roles?.worker?.mcp_servers}
                  />
                  <AgentMonitor
                    agent={agents.validator}
                    colorScheme="purple"
                    icon="◆"
                    featureTitle={null}
                    skills={agentConfig?.roles?.validator?.skills}
                    mcpServers={agentConfig?.roles?.validator?.mcp_servers}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {/* Left — Features */}
              <FeatureSidebar
                features={state.features || []}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />

              {/* Center — Agent monitors */}
              <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-3 gap-3">
                {/* Data flow pipeline */}
                <DataFlowPipeline agents={agents} activeRole={activeRole} agentConfig={agentConfig} />

                {/* Three agent panels */}
                <div className="flex-1 grid grid-cols-3 gap-3 min-h-0">
                  <AgentMonitor
                    agent={agents.orchestrator}
                    colorScheme="cyan"
                    icon="◇"
                    featureTitle={null}
                    skills={agentConfig?.roles?.orchestrator?.skills}
                    mcpServers={agentConfig?.roles?.orchestrator?.mcp_servers}
                  />
                  <AgentMonitor
                    agent={agents.worker}
                    colorScheme="green"
                    icon="◈"
                    featureTitle={selectedFeature?.title}
                    skills={agentConfig?.roles?.worker?.skills}
                    mcpServers={agentConfig?.roles?.worker?.mcp_servers}
                  />
                  <AgentMonitor
                    agent={agents.validator}
                    colorScheme="purple"
                    icon="◆"
                    featureTitle={null}
                    skills={agentConfig?.roles?.validator?.skills}
                    mcpServers={agentConfig?.roles?.validator?.mcp_servers}
                  />
                </div>
              </div>

              {/* Right — Detail */}
              <DetailPanel detail={detail} />
            </div>
          )}
        </div>
      </div>
    </LangContext.Provider>
  )
}

function TopBar({ mission, summary, connected, lang, onLangChange, onReset }: {
  mission: any; summary: any; connected: boolean; lang: Lang; onLangChange: (l: Lang) => void; onReset: () => void
}) {
  const pct = summary && summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="flex items-center justify-between px-5 py-2 border-b border-[rgba(0,240,255,0.06)] bg-[rgba(6,6,17,0.8)] backdrop-blur-xl shrink-0">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="hex-icon bg-[rgba(0,240,255,0.12)] text-[var(--c-accent)]" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
            ◇
          </div>
          <span style={{ fontFamily: 'var(--font-display)' }} className="text-sm font-bold tracking-[3px] text-[var(--c-accent)] uppercase">
            Mission Control
          </span>
        </div>
        {mission && (
          <>
            <div className="h-4 w-px bg-[rgba(0,240,255,0.1)]" />
            <span className="text-xs text-[var(--c-text-dim)] max-w-[260px] truncate" style={{ fontFamily: 'var(--font-body)' }}>{mission.goal}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* Clock */}
        <span className="text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-text-dim)' }}>
          {time.toLocaleTimeString('en-GB', { hour12: false })}
        </span>

        {summary && (
          <>
            <div className="h-4 w-px bg-[rgba(0,240,255,0.1)]" />
            <div className="flex items-center gap-2">
              <div className="w-28 h-1 rounded-full bg-[rgba(0,240,255,0.06)] overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, var(--c-accent), var(--c-accent2))',
                }} />
              </div>
              <span className="text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-text-dim)' }}>
                {summary.completed}/{summary.total}
              </span>
            </div>
          </>
        )}

        <div className="h-4 w-px bg-[rgba(0,240,255,0.1)]" />

        <div className="flex items-center gap-1.5">
          <div className={`status-dot ${connected ? 'bg-[var(--c-accent4)]' : 'bg-red-400'} ${connected ? 'animate-soft-pulse' : ''}`} />
          <span className="text-[10px] uppercase tracking-wider" style={{ fontFamily: 'var(--font-display)', color: 'var(--c-text-dim)' }}>
            {connected ? 'Online' : 'Offline'}
          </span>
        </div>

        <select value={lang} onChange={(e) => onLangChange(e.target.value as Lang)}
          className="bg-transparent border border-[rgba(0,240,255,0.1)] text-[var(--c-text-dim)] text-[10px] rounded px-1.5 py-0.5
            focus:outline-none cursor-pointer" style={{ fontFamily: 'var(--font-mono)' }}>
          <option value="zh">中文</option>
          <option value="en">EN</option>
        </select>

        {mission && (
          <button onClick={onReset} title="Reset Mission"
            className="text-[10px] px-2 py-0.5 rounded border border-[rgba(255,61,142,0.15)] text-[rgba(255,61,142,0.5)] hover:text-[var(--c-accent3)] hover:border-[rgba(255,61,142,0.3)] transition-colors"
            style={{ fontFamily: 'var(--font-mono)' }}>
            RESET
          </button>
        )}
      </div>
    </div>
  )
}

function getActiveRole(agents: Record<string, AgentInfo>): string | null {
  for (const role of ['orchestrator', 'worker', 'validator'] as const) {
    if (agents[role]?.status === 'running') return role
  }
  return null
}
