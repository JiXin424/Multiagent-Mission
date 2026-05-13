import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

const AUTH_KEY = 'mission_auth'

interface AuthContextValue {
  isAuthenticated: boolean
  username: string | null
  login: (credentials: { username: string; password: string }) => boolean
  logout: () => void
}

const VALID_CREDENTIALS = { username: 'admin', password: 'admin' }

const AuthContext = createContext<AuthContextValue>({
  isAuthenticated: false,
  username: null,
  login: () => false,
  logout: () => {},
})

function readStoredAuth(): { isAuthenticated: boolean; username: string | null } {
  try {
    const stored = localStorage.getItem(AUTH_KEY)
    if (stored) {
      const data = JSON.parse(stored)
      if (data && data.username) {
        return { isAuthenticated: true, username: data.username }
      }
    }
  } catch { /* ignore */ }
  return { isAuthenticated: false, username: null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(() => readStoredAuth().username)

  const isAuthenticated = username !== null

  const login = useCallback((credentials: { username: string; password: string }): boolean => {
    if (credentials.username === VALID_CREDENTIALS.username && credentials.password === VALID_CREDENTIALS.password) {
      setUsername(credentials.username)
      localStorage.setItem(AUTH_KEY, JSON.stringify({ username: credentials.username }))
      return true
    }
    return false
  }, [])

  const logout = useCallback(() => {
    setUsername(null)
    localStorage.removeItem(AUTH_KEY)
  }, [])

  return (
    <AuthContext.Provider value={{ isAuthenticated, username, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
