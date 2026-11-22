import { useState, useEffect } from 'react'
import { User } from './types'
import LoginPage from './pages/LoginPage'
import ChatPage from './pages/ChatPage'
import { connectSocket, disconnectSocket } from './services/socket'

// Read user from localStorage on first load
function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('currentUser')
    if (!raw) return null
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(getStoredUser)

  // Connect/disconnect socket based on login state
  useEffect(() => {
    if (currentUser) {
      connectSocket(currentUser.id, currentUser.name)
    } else {
      disconnectSocket()
    }
    return () => {}
  }, [currentUser?.id])

  function handleLogin(user: User) {
    localStorage.setItem('currentUser', JSON.stringify(user))
    setCurrentUser(user)
  }

  function handleLogout() {
    localStorage.removeItem('currentUser')
    setCurrentUser(null)
  }

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />
  }

  return <ChatPage currentUser={currentUser} onLogout={handleLogout} onUserUpdated={setCurrentUser} />
}
