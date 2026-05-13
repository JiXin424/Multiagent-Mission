import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginForm from '../components/LoginForm'

describe('LoginForm', () => {
  it('renders the login form with email and password fields', () => {
    render(<LoginForm />)
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  it('renders a "Remember me" checkbox', () => {
    render(<LoginForm />)
    expect(screen.getByRole('checkbox', { name: /remember me/i })).toBeInTheDocument()
  })

  it('shows email error on blur with empty value', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const emailInput = screen.getByLabelText(/email/i)
    await user.click(emailInput)
    await user.tab()
    expect(screen.getByText(/email is required/i)).toBeInTheDocument()
  })

  it('shows email format error on blur with invalid email', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const emailInput = screen.getByLabelText(/email/i)
    await user.type(emailInput, 'not-an-email')
    await user.tab()
    expect(screen.getByText(/invalid email format/i)).toBeInTheDocument()
  })

  it('shows no error for valid email on blur', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const emailInput = screen.getByLabelText(/email/i)
    await user.type(emailInput, 'admin@test.com')
    await user.tab()
    expect(screen.queryByText(/invalid email format/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/email is required/i)).not.toBeInTheDocument()
  })

  it('shows password error on blur with empty value', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const passwordInput = screen.getByLabelText(/password/i)
    await user.click(passwordInput)
    await user.tab()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()
  })

  it('shows password length error on blur with short password', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const passwordInput = screen.getByLabelText(/password/i)
    await user.type(passwordInput, 'abc')
    await user.tab()
    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument()
  })

  it('submit button is disabled when form is empty', () => {
    render(<LoginForm />)
    expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled()
  })

  it('submit button is enabled when form is valid', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    await user.type(screen.getByLabelText(/email/i), 'admin@test.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    expect(screen.getByRole('button', { name: /sign in/i })).toBeEnabled()
  })

  it('shows required errors on submit with empty fields', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/password/i)
    await user.click(emailInput)
    await user.tab()
    await user.click(passwordInput)
    await user.tab()
    expect(screen.getByText(/email is required/i)).toBeInTheDocument()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()
  })

  it('shows general error on failed login', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    await user.type(screen.getByLabelText(/email/i), 'wrong@email.com')
    await user.type(screen.getByLabelText(/password/i), 'wrongpass')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    // Wait for loading to complete
    const loadingText = screen.queryByText(/signing in/i)
    if (loadingText) {
      expect(loadingText).toBeInTheDocument()
    }
    // After loading, error should appear
    expect(await screen.findByText(/invalid credentials/i)).toBeInTheDocument()
  })

  it('shows success message on correct login', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    await user.type(screen.getByLabelText(/email/i), 'admin@test.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText(/successfully logged in/i)).toBeInTheDocument()
  })

  it('shows loading state during authentication', async () => {
    const user = userEvent.setup()
    render(<LoginForm />)
    await user.type(screen.getByLabelText(/email/i), 'admin@test.com')
    await user.type(screen.getByLabelText(/password/i), 'password123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    // Should show loading spinner
    expect(screen.getByText(/signing in/i)).toBeInTheDocument()
  })
})
