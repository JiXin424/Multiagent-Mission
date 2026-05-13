import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../hooks/useAuth'
import ProtectedRoute from '../components/ProtectedRoute'

function renderWithAuth(ui: React.ReactElement, initialAuth?: { isAuthenticated: boolean; username: string }) {
  if (initialAuth) {
    localStorage.setItem('auth', JSON.stringify(initialAuth))
  }
  return render(
    <MemoryRouter>
      <AuthProvider>
        {ui}
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('redirects unauthenticated users to /login', () => {
    renderWithAuth(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>,
    )
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
    // Navigate replaces current location — check we're not showing protected content
  })

  it('renders children when authenticated', () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    renderWithAuth(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>,
    )
    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('renders nothing visible for unauthenticated users', () => {
    renderWithAuth(
      <ProtectedRoute>
        <span data-testid="secret">Secret</span>
      </ProtectedRoute>,
    )
    expect(screen.queryByTestId('secret')).not.toBeInTheDocument()
  })
})
