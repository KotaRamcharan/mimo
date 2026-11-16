import { useEffect, useState } from 'react'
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
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState<string | null>(null)

  useEffect(() => {
    api.getUsers(currentUser.id)
      .then(setUsers)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [currentUser.id])

  async function handleSelectUser(user: User) {
    if (creating) return
    setCreating(user.id)
    try {
      const conv = await api.createConversation(currentUser.id, user.id)
      onConversationCreated(conv)
      onClose()
    } catch (err: any) {
      alert('Failed to create conversation: ' + (err.message || 'Unknown error'))
    } finally {
      setCreating(null)
    }
  }

  // Close on overlay click
  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-box">
        <div className="modal-header">
          <span className="modal-title">New Chat</span>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {loading && <div className="modal-loading">Loading users...</div>}

          {!loading && users.length === 0 && (
            <div className="modal-empty">No other users found.</div>
          )}

          {!loading && users.map((user) => (
            <div
              key={user.id}
              className="user-list-item"
              onClick={() => handleSelectUser(user)}
            >
              <img
                className="user-list-avatar"
                src={getAvatarUrl(user)}
                alt={user.name}
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    `https://api.dicebear.com/7.x/initials/svg?seed=${user.name}`
                }}
              />
              <div>
                <div className="user-list-name">
                  {creating === user.id ? 'Opening...' : user.name}
                </div>
                <div className="user-list-email">{user.email}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

