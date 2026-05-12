import { useState, useEffect } from 'react'
import { useLang } from '../hooks/useLang'
import { text } from '../i18n'

export default function ContractView() {
  const { lang } = useLang()
  const [content, setContent] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/contract')
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setContent(d.content))
      .catch(() => {})
  }, [])

  if (!content) return null

  const lines = content.split('\n')
  const sections: { title: string; assertions: { id: string; text: string }[] }[] = []
  let current: { title: string; assertions: { id: string; text: string }[] } | null = null

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)/)
    if (heading) {
      current = { title: heading[1], assertions: [] }
      sections.push(current)
      continue
    }
    const assertion = line.match(/^-\s+(A\d+-\d+):\s+(.+)/)
    if (assertion && current) {
      current.assertions.push({ id: assertion[1], text: assertion[2] })
    }
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
      <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-3">
        {text('validation_contract', lang)}
      </h2>
      <div className="space-y-3">
        {sections.map((s) => (
          <div key={s.title}>
            <h3 className="text-sm font-medium text-white mb-1">{s.title}</h3>
            <div className="space-y-0.5">
              {s.assertions.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-sm px-2 py-1 bg-gray-800/30 rounded">
                  <span className="text-xs font-mono text-gray-500">{a.id}</span>
                  <span className="text-gray-400">{a.text}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
