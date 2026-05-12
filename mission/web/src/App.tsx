import { useState, useEffect, useCallback } from 'react'
import type { FeatureDetail, Feature, Lang } from './types'
import { useWebSocket } from './hooks/useWebSocket'
import { LangContext } from './hooks/useLang'
import { text } from './i18n'
import MissionHeader from './components/MissionHeader'
import FeatureTimeline from './components/FeatureTimeline'
import FeatureDetailComponent from './components/FeatureDetail'
import ContractView from './components/ContractView'

const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`

export default function App() {
  const { state, connected } = useWebSocket(wsUrl)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<FeatureDetail | null>(null)
  const [lang, setLang] = useState<Lang>(() => {
    return (localStorage.getItem('lang') as Lang) || 'zh'
  })

  const handleSetLang = useCallback((l: Lang) => {
    setLang(l)
    localStorage.setItem('lang', l)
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

  if (!state?.mission) {
    return (
      <LangContext.Provider value={{ lang, setLang: handleSetLang }}>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="text-4xl mb-4 opacity-50">◎</div>
            <p className="text-gray-500">
              {connected ? text('waiting', lang) : text('connecting', lang)}
            </p>
            <p className="text-gray-600 text-sm mt-2">
              {text('run_hint', lang)} <code className="text-gray-400 bg-gray-800 px-1.5 py-0.5 rounded">python3 main.py serve</code> {text('to_start', lang)}
            </p>
            <div className="mt-6">
              <LangSelect lang={lang} onChange={handleSetLang} />
            </div>
          </div>
        </div>
      </LangContext.Provider>
    )
  }

  return (
    <LangContext.Provider value={{ lang, setLang: handleSetLang }}>
      <div className="min-h-screen bg-gray-950">
        <div className="max-w-7xl mx-auto p-4 space-y-4">
          {/* Top bar */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-600">{text('mission_control', lang)}</span>
            <div className="flex items-center gap-3">
              <LangSelect lang={lang} onChange={handleSetLang} />
              <span className={`text-xs ${connected ? 'text-emerald-500' : 'text-red-500'}`}>
                {connected ? text('connected', lang) : text('disconnected', lang)}
              </span>
            </div>
          </div>

          <MissionHeader mission={state.mission} summary={state.summary} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-1">
              <FeatureTimeline
                features={state.features}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
            <div className="lg:col-span-2 space-y-4">
              {detail && <FeatureDetailComponent detail={detail} />}
              <ContractView />
            </div>
          </div>
        </div>
      </div>
    </LangContext.Provider>
  )
}

function LangSelect({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <select
      value={lang}
      onChange={(e) => onChange(e.target.value as Lang)}
      className="bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded px-2 py-1
        focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
    >
      <option value="zh">简体中文</option>
      <option value="en">English</option>
    </select>
  )
}
