import { useState, useEffect, useRef } from 'react'
import { useAuth, useClerk, HandleSSOCallback } from '@clerk/react'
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

interface ClerkBridgeProps {
  currentUser: User | null
  onSyncedLogin: (user: User) => void
  onSyncStart: (syncing: boolean) => void
  onSyncError: (msg: string) => void
  signOutRef: React.MutableRefObject<(() => Promise<void>) | null>
}

function ClerkSessionBridge({
  currentUser,
  onSyncedLogin,
  onSyncStart,
  onSyncError,
  signOutRef,
}: ClerkBridgeProps) {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const clerk = useClerk()
  const syncingRef = useRef(false)

  useEffect(() => {
    signOutRef.current = async () => {
      if (isSignedIn) {
        await clerk.signOut()
      }
    }
  }, [isSignedIn, clerk, signOutRef])

  useEffect(() => {
    if (!isLoaded || !isSignedIn || currentUser || syncingRef.current) return

    syncingRef.current = true
    onSyncStart(true)
    onSyncError('')

    getToken()
      .then(async (token) => {
        if (!token) throw new Error('Missing Clerk session token')
        const user = await api.clerkGoogleLogin(token)
        onSyncedLogin(user)
      })
      .catch(async (err: any) => {
        onSyncError(err?.message || 'Google sign-in sync failed')
        try {
          await clerk.signOut()
        } catch {}
      })
      .finally(() => {
        syncingRef.current = false
        onSyncStart(false)
      })
  }, [isLoaded, isSignedIn, currentUser, getToken, clerk, onSyncedLogin, onSyncStart, onSyncError])

  return null
}

interface AppProps {
  clerkEnabled?: boolean
}

export default function App({ clerkEnabled = false }: AppProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(getStoredUser)
  const [googleSyncing, setGoogleSyncing] = useState(false)
  const [googleError, setGoogleError] = useState('')
  const clerkSignOutRef = useRef<(() => Promise<void>) | null>(null)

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

  // Handle Clerk Google OAuth redirect callback
  if (clerkEnabled && typeof window !== 'undefined' && window.location.pathname === '/sso-callback') {
    return (
      <HandleSSOCallback
        navigateToApp={() => window.location.replace('/')}
        navigateToSignIn={() => window.location.replace('/')}
        navigateToSignUp={() => window.location.replace('/')}
      />
    )
  }

  function handleLogin(user: User) {
    localStorage.setItem('currentUser', JSON.stringify(user))
    setCurrentUser(user)
  }

  async function handleLogout() {
    localStorage.removeItem('currentUser')
    setCurrentUser(null)
    try {
      await clerkSignOutRef.current?.()
    } catch {}
  }

  return (
    <>
      {clerkEnabled && (
        <ClerkSessionBridge
          currentUser={currentUser}
          onSyncedLogin={handleLogin}
          onSyncStart={setGoogleSyncing}
          onSyncError={setGoogleError}
          signOutRef={clerkSignOutRef}
        />
      )}

      {!currentUser ? (
        <LoginPage
          onLogin={handleLogin}
          clerkEnabled={clerkEnabled}
          googleSyncing={googleSyncing}
          googleError={googleError}
        />
      ) : (
        <ChatPage currentUser={currentUser} onLogout={handleLogout} onUserUpdated={setCurrentUser} />
      )}
    </>
  )
}
