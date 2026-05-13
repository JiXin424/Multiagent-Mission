import { createContext, useContext } from 'react'
import type { Lang } from '../types'

interface LangContextValue {
  lang: Lang
  setLang: (l: Lang) => void
}

export const LangContext = createContext<LangContextValue>({
  lang: 'en',
  setLang: () => {},
})

export function useLang() {
  return useContext(LangContext)
}
