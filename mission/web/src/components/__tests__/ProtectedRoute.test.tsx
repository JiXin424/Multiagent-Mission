import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '../../contexts/AuthContext'
import ProtectedRoute from '../ProtectedRoute'

function HomePage() {
  return <div data-testid="home-page">Home</div>
}

function Dashboard() {
  return <div data-testid="dashboard">Dashboard</div>
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('A004-3: ProtectedRoute integration test', () => {
    it('redirects to /login when unauthenticated', () => {
      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      )

      expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument()
      expect(screen.getByTestId('login-page')).toBeInTheDocument()
    })

    it('renders children when authenticated', () => {
      localStorage.setItem('mission_auth', JSON.stringify({ username: 'admin' }))

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <Routes>
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      )

      expect(screen.getByTestId('dashboard')).toBeInTheDocument()
    })

    it('redirects from root route when unauthenticated', () => {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
              <Route path="/" element={
                <ProtectedRoute>
                  <HomePage />
                </ProtectedRoute>
              } />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      )

      expect(screen.queryByTestId('home-page')).not.toBeInTheDocument()
      expect(screen.getByTestId('login-page')).toBeInTheDocument()
    })

    it('multiple protected routes all redirect when unauthenticated', () => {
      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
              <Route path="/" element={
                <ProtectedRoute>
                  <HomePage />
                </ProtectedRoute>
              } />
              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      )

      expect(screen.queryByTestId('home-page')).not.toBeInTheDocument()
      expect(screen.queryByTestId('dashboard')).not.toBeInTheDocument()
      expect(screen.getByTestId('login-page')).toBeInTheDocument()
    })
  })
})
