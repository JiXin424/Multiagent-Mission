import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginForm from '../components/LoginForm'

describe('LoginForm', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders username and password input fields', () => {
    render(<LoginForm onLogin={vi.fn()} />)
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  it('validates empty username before submission', async () => {
    const user = userEvent.setup()
    render(<LoginForm onLogin={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByText('Username is required')).toBeInTheDocument()
  })

  it('validates empty password before submission', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn()
    render(<LoginForm onLogin={onLogin} />)
    await user.type(screen.getByLabelText('Username'), 'admin')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByText('Password is required')).toBeInTheDocument()
    expect(onLogin).not.toHaveBeenCalled()
  })

  it('shows error for invalid credentials without calling onLogin', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn()
    render(<LoginForm onLogin={onLogin} />)
    await user.type(screen.getByLabelText('Username'), 'wrong')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(onLogin).not.toHaveBeenCalled()
    expect(screen.getByText('Invalid username or password')).toBeInTheDocument()
  })

  it('stores auth in localStorage and calls onLogin with valid credentials', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockReturnValue(true)
    render(<LoginForm onLogin={onLogin} />)
    await user.type(screen.getByLabelText('Username'), 'admin')
    await user.type(screen.getByLabelText('Password'), 'admin')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(onLogin).toHaveBeenCalledWith('admin', 'admin')
    expect(screen.queryByText(/invalid|error|required/i)).not.toBeInTheDocument()
    const stored = JSON.parse(localStorage.getItem('auth')!)
    expect(stored).toEqual({ isAuthenticated: true, username: 'admin' })
  })

  it('removes localStorage auth if onLogin returns false', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockReturnValue(false)
    render(<LoginForm onLogin={onLogin} />)
    await user.type(screen.getByLabelText('Username'), 'admin')
    await user.type(screen.getByLabelText('Password'), 'admin')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(onLogin).toHaveBeenCalledWith('admin', 'admin')
    expect(localStorage.getItem('auth')).toBeNull()
  })
})
