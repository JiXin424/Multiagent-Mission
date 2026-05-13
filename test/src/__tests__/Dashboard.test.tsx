import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../hooks/useAuth'
import Dashboard from '../pages/Dashboard'

function renderDashboard(auth?: { isAuthenticated: boolean; username: string }) {
  if (auth) {
    localStorage.setItem('auth', JSON.stringify(auth))
  }
  return render(
    <MemoryRouter>
      <AuthProvider>
        <Dashboard />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Dashboard', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders the Dashboard heading', () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    renderDashboard()
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('displays the welcome message with username', () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    renderDashboard()
    expect(screen.getByText('Welcome, admin!')).toBeInTheDocument()
  })

  it('renders a logout button', () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    renderDashboard()
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument()
  })

  it('calls logout when logout button is clicked', async () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    const user = userEvent.setup()
    renderDashboard()
    await user.click(screen.getByRole('button', { name: /logout/i }))
    expect(localStorage.getItem('auth')).toBeNull()
  })
})
