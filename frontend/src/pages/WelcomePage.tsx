import { useAuth } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import './WelcomePage.css'

function WelcomePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="welcome-container">
      <header className="welcome-header">
        <div className="header-left">
          <h1>AI Dev Platform</h1>
          <nav className="main-nav">
            <button
              onClick={() => navigate('/documents')}
              className="nav-button"
            >
              需求文档
            </button>
          </nav>
        </div>
        <div className="user-info">
          <span>欢迎, {user?.username}</span>
          <button onClick={handleLogout} className="logout-button">
            退出登录
          </button>
        </div>
      </header>
      <main className="welcome-content">
        <div className="welcome-card">
          <h2>欢迎使用 AI Dev Platform</h2>
          <p>您已成功登录系统</p>
          {user?.email && (
            <p className="user-email">邮箱: {user.email}</p>
          )}
          <div className="menu-actions">
            <button
              onClick={() => navigate('/documents')}
              className="menu-button"
            >
              需求文档
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

export default WelcomePage
