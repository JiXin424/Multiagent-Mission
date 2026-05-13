import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import LoginForm from '../components/LoginForm'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()

  function handleLogin(credentials: { username: string; password: string }) {
    const success = login(credentials)
    if (success) {
      navigate('/')
    }
  }

  return (
    <div data-testid="login-page">
      <LoginForm onLogin={handleLogin} />
    </div>
  )
}
