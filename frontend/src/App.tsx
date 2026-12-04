import { useState, useEffect } from 'react'
import { User } from './types'
import LoginPage from './pages/LoginPage'
import ChatPage from './pages/ChatPage'
import { connectSocket, disconnectSocket } from './services/socket'
import { api } from './services/api'
import { applyTheme, getStoredTheme, THEME_STORAGE_KEY, ThemePreference } from './utils/theme'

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

  // Sync theme on mount and react to OS changes when set to 'system'
  useEffect(() => {
    const syncSystem = () => {
      if (getStoredTheme() === 'system') {
        applyTheme('system', false)
      }
    }
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener?.('change', syncSystem)
    return () => media?.removeEventListener?.('change', syncSystem)
  }, [])

  // Connect/disconnect socket and sync user's saved theme preference from backend
  useEffect(() => {
    if (currentUser) {
      connectSocket(currentUser.id, currentUser.name)

      api.getSettings(currentUser.id)
        .then((settings) => {
          const remoteTheme = settings?.theme as ThemePreference | undefined
          if (remoteTheme === 'dark' || remoteTheme === 'light') {
            applyTheme(remoteTheme)
          } else if (remoteTheme === 'system' && localStorage.getItem(THEME_STORAGE_KEY) === 'system') {
            applyTheme('system')
          }
        })
        .catch(() => {})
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
