import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'

interface AuthContextType {
  isAuthenticated: boolean
  username: string | null
  login: (username: string, password: string) => boolean
  logout: () => void
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  username: null,
  login: () => false,
  logout: () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [username, setUsername] = useState<string | null>(null)

  useEffect(() => {
    // NOTE: localStorage-based auth is demo-only and vulnerable to XSS session theft.
    const stored = localStorage.getItem('auth')
    if (stored) {
      try {
        const data = JSON.parse(stored)
        if (data.isAuthenticated && data.username) {
          setIsAuthenticated(true)
          setUsername(data.username)
        }
      } catch {
        localStorage.removeItem('auth')
      }
    }
  }, [])

  function login(user: string, password: string): boolean {
    // TODO: Replace with real authentication before production use
    if (user === 'admin' && password === 'admin') {
      setIsAuthenticated(true)
      setUsername(user)
      localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: user }))
      return true
    }
    return false
  }

  function logout() {
    setIsAuthenticated(false)
    setUsername(null)
    localStorage.removeItem('auth')
  }

  return (
    <AuthContext.Provider value={{ isAuthenticated, username, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
