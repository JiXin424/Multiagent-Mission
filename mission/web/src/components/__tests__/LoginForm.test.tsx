import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginForm from '../LoginForm'

describe('LoginForm', () => {
  const mockLogin = vi.fn()

  beforeEach(() => {
    mockLogin.mockReset()
  })

  it('A002-1: renders username input, password input, and submit button', () => {
    render(<LoginForm onLogin={mockLogin} />)

    expect(screen.getByLabelText('username')).toBeInTheDocument()
    expect(screen.getByLabelText('password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /login|登录|submit/i })).toBeInTheDocument()
  })

  it('A002-2: shows validation errors when submitting empty fields', async () => {
    const user = userEvent.setup()
    render(<LoginForm onLogin={mockLogin} />)

    await user.click(screen.getByRole('button', { name: /login|登录|submit/i }))

    await waitFor(() => {
      const errors = document.querySelectorAll('[data-testid="field-error"]')
      expect(errors.length).toBeGreaterThanOrEqual(2)
      errors.forEach(el => {
        const text = el.textContent?.toLowerCase() || ''
        expect(text).toMatch(/required|请输入/)
      })
    })
  })

  it('A002-3: shows error for wrong credentials', async () => {
    const user = userEvent.setup()
    render(<LoginForm onLogin={mockLogin} />)

    await user.type(screen.getByLabelText('username'), 'wrong')
    await user.type(screen.getByLabelText('password'), 'wrong')
    await user.click(screen.getByRole('button', { name: /login|登录|submit/i }))

    await waitFor(() => {
      expect(screen.getByText(/invalid|错误|incorrect/i)).toBeInTheDocument()
    })
  })

  it('A002-4: calls auth login with admin/admin on correct credentials', async () => {
    const user = userEvent.setup()
    render(<LoginForm onLogin={mockLogin} />)

    await user.type(screen.getByLabelText('username'), 'admin')
    await user.type(screen.getByLabelText('password'), 'admin')
    await user.click(screen.getByRole('button', { name: /login|登录|submit/i }))

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledOnce()
      expect(mockLogin).toHaveBeenCalledWith({ username: 'admin', password: 'admin' })
    })
  })

  it('A002-5: password input has type="password"', () => {
    render(<LoginForm onLogin={mockLogin} />)

    expect(document.querySelector('input[type="password"]')).not.toBeNull()
  })
})
