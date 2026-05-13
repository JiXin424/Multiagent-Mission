import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function Dashboard() {
  const { username, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <div data-testid="dashboard">
      <h1 data-testid="welcome-message">Welcome, {username}</h1>
      <button data-testid="logout-button" onClick={handleLogout}>Logout</button>
    </div>
  )
}
