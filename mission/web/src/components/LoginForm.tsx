import { useState, type FormEvent } from 'react'

const VALID_CREDENTIALS = { username: 'admin', password: 'admin' }

interface LoginFormProps {
  onLogin: (credentials: { username: string; password: string }) => void
}

export default function LoginForm({ onLogin }: LoginFormProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [authError, setAuthError] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()

    const newErrors: Record<string, string> = {}
    if (!username.trim()) newErrors.username = 'Username is required'
    if (!password.trim()) newErrors.password = 'Password is required'

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      setAuthError('')
      return
    }

    if (username === VALID_CREDENTIALS.username && password === VALID_CREDENTIALS.password) {
      setErrors({})
      setAuthError('')
      onLogin({ username, password })
    } else {
      setErrors({})
      setAuthError('Invalid username or password')
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="username">Username</label>
        <input
          id="username"
          aria-label="username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        {errors.username && (
          <span data-testid="field-error">{errors.username}</span>
        )}
      </div>

      <div>
        <label htmlFor="password">Password</label>
        <input
          id="password"
          aria-label="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {errors.password && (
          <span data-testid="field-error">{errors.password}</span>
        )}
      </div>

      <button type="submit">Login</button>

      {authError && <span>{authError}</span>}
    </form>
  )
}
