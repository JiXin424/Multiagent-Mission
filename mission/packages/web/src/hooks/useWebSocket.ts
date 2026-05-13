import { useEffect, useRef, useCallback, useState } from 'react'
import type { StateUpdate, AgentEvent, AgentInfo, AgentEventData, EventHistory, WsMessage } from '../types'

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
  const prevMissionId = useRef<string | null>(null)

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
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: event.data, type: 'stdout', timestamp: event.timestamp }]
      } else if (event.type === 'agent_stderr') {
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: event.data, type: 'stderr', timestamp: event.timestamp }]
      } else if (event.type === 'agent_end') {
        updated.status = event.data.includes('exit_code=0') ? 'success' : 'error'
        updated.lines = [...updated.lines.slice(-MAX_LINES), { text: `Process ended: ${event.data}`, type: 'system', timestamp: event.timestamp }]
      }

      return { ...prev, [event.role]: updated }
    })
  }, [])

  const connect = useCallback(() => {
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      setTimeout(connect, 3000)
    }
    ws.onmessage = (e) => {
      try {
        const data: WsMessage = JSON.parse(e.data)
        if (data.type === 'state_update') {
          const su = data as StateUpdate
          // Detect new mission → reset agent panels
          const mid = su.mission?.id
          if (mid && mid !== prevMissionId.current) {
            prevMissionId.current = mid
            setAgents(makeIdleAgents())
          }
          setState(su)
        } else if (data.type === 'agent_event') {
          const ev = (data as AgentEventData).event
          console.log('[WS] agent_event:', ev.role, ev.type, ev.data?.slice(0, 60))
          handleEvent(ev)
        } else if (data.type === 'event_history') {
          const events = (data as EventHistory).events
          console.log('[WS] event_history:', events.length, 'events')
          events.forEach(handleEvent)
        }
      } catch (err) { console.error('[WS] parse error:', err) }
    }
  }, [url, handleEvent])

  useEffect(() => {
    connect()
    return () => wsRef.current?.close()
  }, [connect])

  const resetAll = useCallback(() => {
    setState(null)
    setAgents(makeIdleAgents())
    prevMissionId.current = null
    fetch('/api/control/reset', { method: 'POST' }).catch(() => {})
  }, [])

  return { state, connected, agents, resetAll }
}
