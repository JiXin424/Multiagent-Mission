import { render, screen, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider, useAuth } from '../AuthContext'

function AuthConsumer() {
  const { isAuthenticated, username, login, logout } = useAuth()
  return (
    <div data-testid="auth-consumer">
      <span data-testid="auth-status">{isAuthenticated ? 'true' : 'false'}</span>
      <span data-testid="auth-username">{username ?? 'none'}</span>
      <button data-testid="login-btn" onClick={() => login({ username: 'admin', password: 'admin' })}>
        Login
      </button>
      <button
        data-testid="login-bad-btn"
        onClick={() => login({ username: 'hacker', password: 'wrong' })}
      >
        LoginBad
      </button>
      <button data-testid="logout-btn" onClick={logout}>Logout</button>
    </div>
  )
}

function renderWithProvider() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('A004-2: AuthContext unit tests', () => {
    it('starts unauthenticated when no localStorage', () => {
      renderWithProvider()
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
      expect(screen.getByTestId('auth-username').textContent).toBe('none')
    })

    it('login with valid credentials sets authenticated state', () => {
      renderWithProvider()
      act(() => {
        screen.getByTestId('login-btn').click()
      })
      expect(screen.getByTestId('auth-status').textContent).toBe('true')
      expect(screen.getByTestId('auth-username').textContent).toBe('admin')
    })

    it('login with invalid credentials keeps unauthenticated', () => {
      renderWithProvider()
      act(() => {
        screen.getByTestId('login-bad-btn').click()
      })
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
    })

    it('logout clears authenticated state', () => {
      renderWithProvider()
      act(() => {
        screen.getByTestId('login-btn').click()
      })
      expect(screen.getByTestId('auth-status').textContent).toBe('true')

      act(() => {
        screen.getByTestId('logout-btn').click()
      })
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
      expect(screen.getByTestId('auth-username').textContent).toBe('none')
    })

    it('persists auth state to localStorage on login', () => {
      renderWithProvider()
      act(() => {
        screen.getByTestId('login-btn').click()
      })

      const stored = localStorage.getItem('mission_auth')
      expect(stored).not.toBeNull()
      const data = JSON.parse(stored!)
      expect(data.username).toBe('admin')
    })

    it('clears localStorage on logout', () => {
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))
      renderWithProvider()
      expect(screen.getByTestId('auth-status').textContent).toBe('true')

      act(() => {
        screen.getByTestId('logout-btn').click()
      })
      expect(localStorage.getItem('mission_auth')).toBeNull()
    })

    it('reads persisted auth state from localStorage on init', () => {
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))
      renderWithProvider()
      expect(screen.getByTestId('auth-status').textContent).toBe('true')
      expect(screen.getByTestId('auth-username').textContent).toBe('admin')
    })

    it('handles corrupt localStorage gracefully', () => {
      localStorage.setItem('mission_auth', 'not-json{{{')
      renderWithProvider()
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
    })

    it('handles empty username in localStorage gracefully', () => {
      localStorage.setItem('mission_auth', JSON.stringify({ username: '' }))
      renderWithProvider()
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
    })

    it('login returns true for valid credentials', () => {
      let result: boolean | undefined
      function LoginReturnConsumer() {
        const { login } = useAuth()
        return <button onClick={() => { result = login({ username: 'admin', password: 'admin' }) }}>go</button>
      }
      const { container } = render(
        <MemoryRouter>
          <AuthProvider>
            <LoginReturnConsumer />
          </AuthProvider>
        </MemoryRouter>
      )
      act(() => {
        container.querySelector('button')!.click()
      })
      expect(result).toBe(true)
    })

    it('login returns false for invalid credentials', () => {
      let result: boolean | undefined
      function LoginReturnConsumer() {
        const { login } = useAuth()
        return <button onClick={() => { result = login({ username: 'bad', password: 'bad' }) }}>go</button>
      }
      const { container } = render(
        <MemoryRouter>
          <AuthProvider>
            <LoginReturnConsumer />
          </AuthProvider>
        </MemoryRouter>
      )
      act(() => {
        container.querySelector('button')!.click()
      })
      expect(result).toBe(false)
    })
  })
})
