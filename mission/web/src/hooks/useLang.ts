import { createContext, useContext } from 'react'
import type { Lang } from '../i18n'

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
