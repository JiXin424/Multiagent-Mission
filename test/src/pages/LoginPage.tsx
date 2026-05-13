import LoginForm from '../components/LoginForm'
import { useAuth } from '../hooks/useAuth'
import { useNavigate } from 'react-router-dom'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()

  function handleLogin(username: string, password: string): boolean {
    const success = login(username, password)
    if (success) {
      navigate('/')
    }
    return success
  }

  return <LoginForm onLogin={handleLogin} />
}
