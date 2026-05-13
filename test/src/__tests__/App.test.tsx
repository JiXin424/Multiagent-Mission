import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../hooks/useAuth'
import App from '../App'

function renderApp(initialRoute = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('renders login page at /login route', () => {
    renderApp('/login')
    expect(screen.getByText('Login')).toBeInTheDocument()
  })

  it('redirects to login when accessing protected route unauthenticated', () => {
    renderApp('/')
    expect(screen.getByText('Login')).toBeInTheDocument()
  })
})
