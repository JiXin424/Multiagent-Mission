import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth } from '../hooks/useAuth'

function AuthConsumer() {
  const { isAuthenticated, username, login, logout } = useAuth()
  return (
    <div>
      <span data-testid="auth-status">{isAuthenticated ? 'authenticated' : 'not-authenticated'}</span>
      <span data-testid="username">{username ?? ''}</span>
      <button data-testid="login-btn" onClick={() => login('admin', 'admin')}>Login</button>
      <button data-testid="logout-btn" onClick={logout}>Logout</button>
    </div>
  )
}

function renderWithAuth() {
  return render(
    <AuthProvider>
      <AuthConsumer />
    </AuthProvider>,
  )
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('starts unauthenticated', () => {
    renderWithAuth()
    expect(screen.getByTestId('auth-status').textContent).toBe('not-authenticated')
  })

  it('login sets authenticated state', async () => {
    const user = userEvent.setup()
    renderWithAuth()
    await user.click(screen.getByTestId('login-btn'))
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated')
    expect(screen.getByTestId('username').textContent).toBe('admin')
  })

  it('login stores auth state in localStorage', async () => {
    const user = userEvent.setup()
    renderWithAuth()
    await user.click(screen.getByTestId('login-btn'))
    const stored = JSON.parse(localStorage.getItem('auth')!)
    expect(stored).toEqual({ isAuthenticated: true, username: 'admin' })
  })

  it('logout clears auth state', async () => {
    const user = userEvent.setup()
    renderWithAuth()
    await user.click(screen.getByTestId('login-btn'))
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated')
    await user.click(screen.getByTestId('logout-btn'))
    expect(screen.getByTestId('auth-status').textContent).toBe('not-authenticated')
    expect(screen.getByTestId('username').textContent).toBe('')
  })

  it('logout removes auth from localStorage', async () => {
    const user = userEvent.setup()
    renderWithAuth()
    await user.click(screen.getByTestId('login-btn'))
    expect(localStorage.getItem('auth')).not.toBeNull()
    await user.click(screen.getByTestId('logout-btn'))
    expect(localStorage.getItem('auth')).toBeNull()
  })

  it('restores auth state from localStorage on mount', () => {
    localStorage.setItem('auth', JSON.stringify({ isAuthenticated: true, username: 'admin' }))
    renderWithAuth()
    expect(screen.getByTestId('auth-status').textContent).toBe('authenticated')
    expect(screen.getByTestId('username').textContent).toBe('admin')
  })

  it('login returns false for invalid credentials', () => {
    let result: boolean | undefined
    function TestComponent() {
      const { login } = useAuth()
      result = login('wrong', 'wrong')
      return null
    }
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>,
    )
    expect(result).toBe(false)
  })

  it('clears corrupt localStorage data', () => {
    localStorage.setItem('auth', 'not-json')
    renderWithAuth()
    expect(screen.getByTestId('auth-status').textContent).toBe('not-authenticated')
    expect(localStorage.getItem('auth')).toBeNull()
  })
})
