import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from '../../contexts/AuthContext'
import ProtectedRoute from '../../components/ProtectedRoute'
import Dashboard from '../../pages/Dashboard'

// Consumer component to expose auth state for testing
function AuthConsumer() {
  const { isAuthenticated, login, logout } = useAuth()
  return (
    <div data-testid="auth-consumer">
      <span data-testid="auth-status">{isAuthenticated ? 'true' : 'false'}</span>
      <button data-testid="login-btn" onClick={() => login({ username: 'admin', password: 'admin' })}>Login</button>
      <button data-testid="logout-btn" onClick={logout}>Logout</button>
    </div>
  )
}

function renderWithRouter(ui: React.ReactElement, initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        {ui}
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('F003: Auth context, route protection, and dashboard page', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('A003-1: AuthContext provides login, logout, and isAuthenticated', () => {
    it('isAuthenticated is initially false when no localStorage', () => {
      renderWithRouter(<AuthConsumer />)
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
    })

    it('login() toggles isAuthenticated to true', async () => {
      const user = userEvent.setup()
      renderWithRouter(<AuthConsumer />)

      expect(screen.getByTestId('auth-status').textContent).toBe('false')
      await user.click(screen.getByTestId('login-btn'))
      expect(screen.getByTestId('auth-status').textContent).toBe('true')
    })

    it('logout() toggles isAuthenticated back to false', async () => {
      const user = userEvent.setup()
      renderWithRouter(<AuthConsumer />)

      await user.click(screen.getByTestId('login-btn'))
      expect(screen.getByTestId('auth-status').textContent).toBe('true')

      await user.click(screen.getByTestId('logout-btn'))
      expect(screen.getByTestId('auth-status').textContent).toBe('false')
    })
  })

  describe('A003-2: Successful login stores auth state in localStorage', () => {
    it('stores auth data in localStorage after login', async () => {
      const user = userEvent.setup()
      renderWithRouter(<AuthConsumer />)

      await user.click(screen.getByTestId('login-btn'))

      const stored = localStorage.getItem('mission_auth')
      expect(stored).not.toBeNull()
      const data = JSON.parse(stored!)
      expect(data.username).toBe('admin')
    })
  })

  describe('A003-3: Page refresh preserves auth state', () => {
    it('reads from localStorage on init and isAuthenticated remains true', () => {
      // Pre-populate localStorage as if we logged in before
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))

      renderWithRouter(<AuthConsumer />)
      expect(screen.getByTestId('auth-status').textContent).toBe('true')
    })
  })

  describe('A003-4: ProtectedRoute redirects to /login when unauthenticated', () => {
    it('redirects to /login without auth', () => {
      renderWithRouter(
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      )

      // The Navigate component redirects — Dashboard should not be rendered
      expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument()
    })

    it('renders children when authenticated', async () => {
      // Pre-authenticate
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))
      renderWithRouter(
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>,
        '/dashboard'
      )

      expect(screen.getByTestId('dashboard')).toBeInTheDocument()
    })
  })

  describe('A003-5: Dashboard displays welcome message with username', () => {
    it('shows the username in the welcome message', () => {
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))
      renderWithRouter(<Dashboard />, '/dashboard')

      const welcome = screen.getByTestId('welcome-message')
      expect(welcome.textContent).toContain('admin')
    })
  })

  describe('A003-6: Logout clears auth state and redirects to /login', () => {
    it('clicking logout clears localStorage and sets isAuthenticated to false', async () => {
      const user = userEvent.setup()
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))

      function AppWithRoutes() {
        return (
          <Routes>
            <Route path="/login" element={<div data-testid="login-page">Login</div>} />
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
          </Routes>
        )
      }

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <AppWithRoutes />
          </AuthProvider>
        </MemoryRouter>
      )

      // Verify we're on dashboard
      expect(screen.getByTestId('dashboard')).toBeInTheDocument()
      expect(screen.getByTestId('welcome-message').textContent).toContain('admin')

      // Click logout
      await user.click(screen.getByTestId('logout-button'))

      // Auth state should be cleared
      expect(localStorage.getItem('mission_auth')).toBeNull()

      // Should navigate to /login — the login page should appear
      await waitFor(() => {
        expect(screen.getByTestId('login-page')).toBeInTheDocument()
      })
      // Dashboard should no longer be rendered
      expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument()
    })
  })
})
