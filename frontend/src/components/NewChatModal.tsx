import { useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../services/api'
import { User, Conversation } from '../types'

interface Props {
  currentUser: User
  onClose: () => void
  onConversationCreated: (conv: Conversation) => void
}

function getAvatarUrl(user: User): string {
  return user.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`
}

export default function NewChatModal({ currentUser, onClose, onConversationCreated }: Props) {
  const [searchEmail, setSearchEmail] = useState('')
  const [searchedUser, setSearchedUser] = useState<User | null>(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [connecting, setConnecting] = useState(false)

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const email = searchEmail.trim()
    if (!email) return

    if (email.toLowerCase() === currentUser.email.toLowerCase()) {
      setError("You cannot start a chat with yourself.")
      setSearchedUser(null)
      return
    }

    setSearching(true)
    setError('')
    setSearchedUser(null)

    try {
      const user = await api.searchUserByEmail(email, currentUser.id)
      setSearchedUser(user)
    } catch (err: any) {
      setError(err.message || 'No user found with that email.')
    } finally {
      setSearching(false)
    }
  }

  async function handleConnect(user: User) {
    if (connecting) return
    setConnecting(true)
    setError('')

    try {
      const conv = await api.createConversation(currentUser.id, user.id)
      onConversationCreated(conv)
      onClose()
    } catch (err: any) {
      setError('Failed to connect: ' + (err.message || 'Unknown error'))
      setConnecting(false)
    }
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-box">
        <div className="modal-header">
          <span className="modal-title">Add Friend / New Chat</span>
          <button className="modal-close-btn" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </div>

        {/* Search by registered email */}
        <form className="modal-search-form" onSubmit={handleSearch}>
          <input
            className="modal-search-input"
            type="email"
            placeholder="Search friend by email..."
            value={searchEmail}
            onChange={(e) => setSearchEmail(e.target.value)}
            autoFocus
          />
          <button className="modal-search-btn" type="submit" disabled={searching || !searchEmail.trim()}>
            {searching ? '...' : 'Search'}
          </button>
        </form>

        <div className="modal-body">
          {error && <div className="modal-error">{error}</div>}

          {searching && <div className="modal-loading">Searching registered users...</div>}

          {!searching && searchedUser && (
            <div className="search-result-card">
              <div className="search-result-info">
                <img
                  className="user-list-avatar"
                  src={getAvatarUrl(searchedUser)}
                  alt={searchedUser.name}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      `https://api.dicebear.com/7.x/initials/svg?seed=${searchedUser.name}`
                  }}
                />
                <div>
                  <div className="user-list-name">{searchedUser.name}</div>
                  <div className="user-list-email">{searchedUser.email}</div>
                </div>
              </div>
              <button
                className="connect-btn"
                onClick={() => handleConnect(searchedUser)}
                disabled={connecting}
              >
                {connecting ? 'Connecting...' : 'Start chat'}
              </button>
            </div>
          )}

          {!searching && !searchedUser && !error && (
            <div className="modal-empty">
              <p>Type your friend&apos;s registered email above to find and connect with them.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
