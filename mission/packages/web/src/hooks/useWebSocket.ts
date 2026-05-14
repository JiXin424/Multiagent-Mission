import { useEffect, useRef, useCallback, useState } from 'react'
import type { StateUpdate, AgentEvent, AgentInfo, AgentEventData, WsMessage } from '../types'

const MAX_LINES = 500

function makeIdleAgents(): Record<string, AgentInfo> {
  return {
    orchestrator: { role: 'orchestrator', status: 'idle', featureId: null, lines: [], startedAt: null },
    worker: { role: 'worker', status: 'idle', featureId: null, lines: [], startedAt: null },
    validator: { role: 'validator', status: 'idle', featureId: null, lines: [], startedAt: null },
  }
}

export function useWebSocket(url: string) {
  const [state, setState] = useState<StateUpdate | null>(null)
  const [connected, setConnected] = useState(false)
  const [agents, setAgents] = useState<Record<string, AgentInfo>>(makeIdleAgents)
  const wsRef = useRef<WebSocket | null>(null)

  const handleEvent = useCallback((event: AgentEvent) => {
    setAgents(prev => {
      const agent = prev[event.role]
      if (!agent) return prev
      const updated = { ...agent }

      if (event.type === 'agent_start') {
        updated.status = 'running'
        updated.featureId = event.feature_id
        updated.lines = [{ text: event.data, type: 'system', timestamp: event.timestamp }]
        updated.startedAt = event.timestamp
      } else if (event.type === 'agent_stdout') {
        updated.status = 'running'
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: event.data, type: 'stdout', timestamp: event.timestamp }]
      } else if (event.type === 'agent_stderr') {
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: event.data, type: 'stderr', timestamp: event.timestamp }]
      } else if (event.type === 'agent_end') {
        updated.status = event.data?.includes('exit_code=0') ? 'success' : 'error'
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: `Process ended: ${event.data}`, type: 'system', timestamp: event.timestamp }]
      }

      return { ...prev, [event.role]: updated }
    })
  }, [])

  // Poll REST API for mission state
  useEffect(() => {
    let active = true
    const poll = async () => {
      while (active) {
        try {
          const mr = await fetch('/api/mission')
          if (!active) break
          if (mr.ok) {
            const mission = await mr.json()
            const fr = await fetch('/api/features')
            if (!active) break
            if (fr.ok) {
              const fd = await fr.json()
              setState({ mission, features: fd.features, summary: fd.summary } as StateUpdate)
            } else {
              setState({ mission } as StateUpdate)
            }
          } else {
            setState(null)
          }
        } catch {}
        await new Promise(r => setTimeout(r, 1500))
      }
    }
    poll()
    return () => { active = false }
  }, [])

  // WebSocket for real-time agent events
  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(url)
      wsRef.current = ws
      ws.onopen = () => setConnected(true)
      ws.onclose = () => { setConnected(false); setTimeout(connect, 3000) }
      ws.onmessage = (e) => {
        try {
          const data: WsMessage = JSON.parse(e.data)
          if (data.type === 'agent_event') {
            handleEvent((data as AgentEventData).event)
          }
        } catch {}
      }
    } catch { setTimeout(connect, 3000) }
  }, [url, handleEvent])

  useEffect(() => {
    connect()
    return () => { wsRef.current?.close(); wsRef.current = null }
  }, [connect])

  const resetAll = useCallback(() => {
    setState(null)
    setAgents(makeIdleAgents())
    fetch('/api/control/reset', { method: 'POST' }).catch(() => {})
  }, [])

  return { state, connected, agents, resetAll }
}
