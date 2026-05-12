import { useEffect, useRef, useCallback, useState } from 'react'
import type { StateUpdate } from '../types'

export function useWebSocket(url: string) {
  const [state, setState] = useState<StateUpdate | null>(null)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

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
        const data = JSON.parse(e.data)
        if (data.type === 'state_update') {
          setState(data)
        }
      } catch { /* ignore parse errors */ }
    }
  }, [url])

  useEffect(() => {
    connect()
    return () => wsRef.current?.close()
  }, [connect])

  return { state, connected }
}
