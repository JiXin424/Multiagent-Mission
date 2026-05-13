import { useState, useEffect } from 'react'
import type { AgentInfo } from '../types'

interface Props {
  agents: Record<string, AgentInfo>
  activeRole: string | null
  agentConfig: any
}

export default function DataFlowPipeline({ agents, activeRole, agentConfig }: Props) {
  return (
    <div className="glass-inner px-5 py-3 shrink-0 flex items-center justify-between gap-2">
      <PipelineNode
        label="ORCHESTRATOR"
        icon="◇"
        status={agents.orchestrator?.status ?? 'idle'}
        color="var(--blue)"
        colorRgb="var(--blue-rgb)"
        active={activeRole === 'orchestrator'}
        model={agentConfig?.roles?.orchestrator?.model}
      />
      <FlowConnector active={activeRole === 'orchestrator'} color="var(--blue)" />
      <PipelineNode
        label="WORKER"
        icon="◈"
        status={agents.worker?.status ?? 'idle'}
        color="var(--green)"
        colorRgb="var(--green-rgb)"
        active={activeRole === 'worker'}
        model={agentConfig?.roles?.worker?.model}
      />
      <FlowConnector active={activeRole === 'validator'} color="var(--purple)" />
      <PipelineNode
        label="VALIDATOR"
        icon="◆"
        status={agents.validator?.status ?? 'idle'}
        color="var(--purple)"
        colorRgb="var(--purple-rgb)"
        active={activeRole === 'validator'}
        model={agentConfig?.roles?.validator?.model}
      />
    </div>
  )
}

function PipelineNode({ label, icon, status, color, colorRgb, active, model }: {
  label: string; icon: string; status: AgentInfo['status']; color: string; colorRgb: string; active: boolean; model?: string
}) {
  const [pulse, setPulse] = useState(false)

  useEffect(() => {
    if (active) {
      setPulse(true)
      const t = setTimeout(() => setPulse(false), 600)
      return () => clearTimeout(t)
    }
  }, [active])

  return (
    <div className={`flex items-center gap-2.5 px-4 py-2 rounded-xl transition-all duration-300 ${pulse ? 'scale-[1.03]' : ''}`}
      style={{
        background: active ? `rgba(${colorRgb}, 0.06)` : 'rgba(255,255,255,0.015)',
        border: `1px solid ${active ? `rgba(${colorRgb}, 0.2)` : 'rgba(255,255,255,0.04)'}`,
        boxShadow: active ? `0 0 24px rgba(${colorRgb}, 0.08)` : 'none',
      }}>
      <span style={{ color, fontSize: '14px' }}>{icon}</span>
      <div>
        <div className="flex items-center gap-2">
          <span style={{ fontFamily: 'var(--font-display)', color: active ? color : 'var(--text-dim)', fontSize: '10px', letterSpacing: '1.5px', fontWeight: 500 }}
            className="uppercase">
            {label}
          </span>
          <div className={`status-dot ${status === 'running' ? 'animate-soft-pulse' : ''}`}
            style={{
              background: status === 'idle' ? 'rgba(255,255,255,0.08)' :
                status === 'running' ? color :
                status === 'success' ? 'var(--green)' :
                status === 'error' ? 'var(--red)' : 'rgba(255,255,255,0.08)',
            }} />
        </div>
        {model && (
          <span className="text-[9px]" style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
            {model}
          </span>
        )}
      </div>
    </div>
  )
}

function FlowConnector({ active, color }: { active: boolean; color: string }) {
  return (
    <div className="flex items-center flex-1 mx-1 min-w-[40px]">
      <svg className="w-full" height="12" viewBox="0 0 100 12" preserveAspectRatio="none">
        <line x1="0" y1="6" x2="100" y2="6"
          stroke={active ? `${color}30` : 'rgba(255,255,255,0.04)'}
          strokeWidth="1" />
        {active && (
          <>
            <circle r="2" cy="6" fill={color}>
              <animate attributeName="cx" from="0" to="100" dur="1.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.8;1" dur="1.5s" repeatCount="indefinite" />
            </circle>
            <circle r="1.5" cy="6" fill={color} opacity="0.5">
              <animate attributeName="cx" from="0" to="100" dur="1.5s" begin="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;0.7;0.7;0" keyTimes="0;0.1;0.8;1" dur="1.5s" begin="0.5s" repeatCount="indefinite" />
            </circle>
            <circle r="1" cy="6" fill={color} opacity="0.3">
              <animate attributeName="cx" from="0" to="100" dur="1.5s" begin="1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;0.5;0.5;0" keyTimes="0;0.1;0.8;1" dur="1.5s" begin="1s" repeatCount="indefinite" />
            </circle>
          </>
        )}
        <polygon points="96,3 100,6 96,9" fill={active ? `${color}50` : 'rgba(255,255,255,0.04)'} />
      </svg>
    </div>
  )
}
