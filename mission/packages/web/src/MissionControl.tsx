import { useState, useEffect, useCallback, useRef } from 'react'
import type { Feature, FeatureDetail, Lang, AgentInfo } from './types'
import { useWebSocket } from './hooks/useWebSocket'
import { LangContext } from './hooks/useLang'
import AgentMonitor from './components/AgentMonitor'
import DataFlowPipeline from './components/DataFlowPipeline'
import FeatureSidebar from './components/FeatureSidebar'
import DetailPanel from './components/DetailPanel'
import LaunchView from './components/LaunchView'
import HistoryDrawer from './components/HistoryDrawer'

const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`

export default function MissionControl() {
  const { state, connected, agents, resetAll } = useWebSocket(wsUrl)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<FeatureDetail | null>(null)
  const [agentConfig, setAgentConfig] = useState<any>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [lang, setLang] = useState<Lang>(() => {
    return (localStorage.getItem('lang') as Lang) || 'zh'
  })

  const missionComplete = useRef(false)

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

  useEffect(() => {
    const ms = state?.mission?.status
    if (ms && (ms === 'completed' || ms === 'partial' || ms === 'failed') && !missionComplete.current) {
      missionComplete.current = true
      const timer = setTimeout(() => {
        resetAll()
        missionComplete.current = false
      }, 5000)
      return () => clearTimeout(timer)
    }
    if (ms === 'running' || ms === 'planning') {
      missionComplete.current = false
    }
  }, [state?.mission?.status, resetAll])

  const activeRole = getActiveRole(agents)
  const selectedFeature = state?.features?.find((f: Feature) => f.id === selectedId)
  const missionFinished = state?.mission?.status === 'completed' || state?.mission?.status === 'partial' || state?.mission?.status === 'failed'

  return (
    <LangContext.Provider value={{ lang, setLang: handleSetLang }}>
      <div className="h-screen flex flex-col overflow-hidden relative">
        {/* Background layers */}
        <div className="bg-grid" />
        <div className="fixed inset-0 z-0 pointer-events-none">
          <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-[0.07]"
            style={{ background: 'radial-gradient(circle, var(--blue), transparent 70%)', filter: 'blur(120px)' }} />
          <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full opacity-[0.05]"
            style={{ background: 'radial-gradient(circle, var(--purple), transparent 70%)', filter: 'blur(100px)' }} />
          <div className="absolute top-[40%] left-[50%] w-[400px] h-[400px] rounded-full opacity-[0.03]"
            style={{ background: 'radial-gradient(circle, var(--cyan), transparent 70%)', filter: 'blur(100px)' }} />
        </div>

        <div className="relative z-10 h-full flex flex-col">
          <TopBar
            mission={state?.mission}
            summary={state?.summary}
            connected={connected}
            lang={lang}
            onLangChange={handleSetLang}
            onReset={resetAll}
            onHistory={() => setShowHistory(!showHistory)}
            missionFinished={missionFinished}
          />

          {!state?.mission ? (
            <div className="flex-1 flex min-h-0 overflow-hidden">
              <div className="flex-1 flex flex-col gap-4 p-4 overflow-y-auto">
                <LaunchView lang={lang} />
              </div>
              <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-4 pl-0 gap-4">
                <DataFlowPipeline agents={agents} activeRole={activeRole} agentConfig={agentConfig} />
                <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
                  <AgentMonitor agent={agents.orchestrator} colorScheme="blue" icon="◇" skills={agentConfig?.roles?.orchestrator?.skills} mcpServers={agentConfig?.roles?.orchestrator?.mcp_servers} />
                  <AgentMonitor agent={agents.worker} colorScheme="green" icon="◈" featureTitle={selectedFeature?.title} skills={agentConfig?.roles?.worker?.skills} mcpServers={agentConfig?.roles?.worker?.mcp_servers} />
                  <AgentMonitor agent={agents.validator} colorScheme="purple" icon="◆" skills={agentConfig?.roles?.validator?.skills} mcpServers={agentConfig?.roles?.validator?.mcp_servers} />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex min-h-0 overflow-hidden">
              <FeatureSidebar features={state.features || []} selectedId={selectedId} onSelect={setSelectedId} />
              <div className="flex-1 flex flex-col min-w-0 overflow-hidden p-4 gap-4">
                <DataFlowPipeline agents={agents} activeRole={activeRole} agentConfig={agentConfig} />
                <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
                  <AgentMonitor agent={agents.orchestrator} colorScheme="blue" icon="◇" skills={agentConfig?.roles?.orchestrator?.skills} mcpServers={agentConfig?.roles?.orchestrator?.mcp_servers} />
                  <AgentMonitor agent={agents.worker} colorScheme="green" icon="◈" featureTitle={selectedFeature?.title} skills={agentConfig?.roles?.worker?.skills} mcpServers={agentConfig?.roles?.worker?.mcp_servers} />
                  <AgentMonitor agent={agents.validator} colorScheme="purple" icon="◆" skills={agentConfig?.roles?.validator?.skills} mcpServers={agentConfig?.roles?.validator?.mcp_servers} />
                </div>
              </div>
              <DetailPanel detail={detail} />
            </div>
          )}

          {missionFinished && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
              <div className="pointer-events-auto glass px-10 py-6 text-center animate-slide-up" style={{ borderColor: 'rgba(var(--green-rgb), 0.2)' }}>
                <div className="text-base font-semibold mb-1.5" style={{ fontFamily: 'var(--font-display)', color: 'var(--green)', letterSpacing: '2px' }}>
                  MISSION {state?.mission?.status?.toUpperCase()}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
                  Returning to launch in 5s...
                </p>
                <button onClick={resetAll} className="btn-cyber mt-4 text-[11px] px-5 py-2">
                  NEW MISSION
                </button>
              </div>
            </div>
          )}
        </div>

        {showHistory && <HistoryDrawer lang={lang} onClose={() => setShowHistory(false)} />}
      </div>
    </LangContext.Provider>
  )
}

function TopBar({ mission, summary, connected, lang, onLangChange, onReset, onHistory, missionFinished }: {
  mission: any; summary: any; connected: boolean; lang: Lang; onLangChange: (l: Lang) => void; onReset: () => void; onHistory: () => void; missionFinished: boolean
}) {
  const pct = summary && summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="flex items-center justify-between px-6 py-2.5 border-b shrink-0"
      style={{ borderColor: 'var(--glass-border)', background: 'rgba(2, 6, 23, 0.7)', backdropFilter: 'blur(20px)' }}>
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: 'rgba(var(--blue-rgb), 0.1)', color: 'var(--blue)' }}>
            <span style={{ fontSize: '14px' }}>◇</span>
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '2px', color: 'var(--text-primary)' }}
            className="text-sm uppercase">Mission Control</span>
        </div>
        {mission && (
          <>
            <div className="h-4 w-px" style={{ background: 'var(--glass-border)' }} />
            <span className="text-xs max-w-[280px] truncate" style={{ color: 'var(--text-dim)' }}>{mission.goal}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        <span className="text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
          {time.toLocaleTimeString('en-GB', { hour12: false })}
        </span>

        {summary && (
          <>
            <div className="h-4 w-px" style={{ background: 'var(--glass-border)' }} />
            <div className="flex items-center gap-2.5">
              <div className="w-32 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.04)' }}>
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--blue), var(--purple))' }} />
              </div>
              <span className="text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                {summary.completed}/{summary.total}
              </span>
            </div>
          </>
        )}

        <div className="h-4 w-px" style={{ background: 'var(--glass-border)' }} />

        <div className="flex items-center gap-1.5">
          <div className={`status-dot ${connected ? 'animate-soft-pulse' : ''}`}
            style={{ background: connected ? 'var(--green)' : 'var(--red)' }} />
          <span className="text-[10px] uppercase tracking-wider" style={{ fontFamily: 'var(--font-display)', color: 'var(--text-dim)', letterSpacing: '1px' }}>
            {connected ? 'Online' : 'Offline'}
          </span>
        </div>

        <button onClick={onHistory} title="Mission History"
          className="text-[10px] px-3 py-1 rounded-lg border transition-all duration-200"
          style={{ fontFamily: 'var(--font-mono)', borderColor: 'rgba(var(--purple-rgb), 0.12)', color: 'rgba(var(--purple-rgb), 0.5)' }}>
          HISTORY
        </button>

        <select value={lang} onChange={(e) => onLangChange(e.target.value as Lang)}
          className="bg-transparent border rounded-lg text-[10px] px-2 py-1 focus:outline-none cursor-pointer"
          style={{ fontFamily: 'var(--font-mono)', borderColor: 'var(--glass-border)', color: 'var(--text-dim)' }}>
          <option value="zh">中文</option>
          <option value="en">EN</option>
        </select>

        {(mission || missionFinished) && (
          <button onClick={onReset} title="Reset Mission"
            className="text-[10px] px-3 py-1 rounded-lg border transition-all duration-200"
            style={{ fontFamily: 'var(--font-mono)', borderColor: 'rgba(var(--red-rgb), 0.12)', color: 'rgba(var(--red-rgb), 0.5)' }}>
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
