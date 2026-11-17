import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { Conversation, User } from '../types'
import NewChatModal from './NewChatModal'

interface Props {
  currentUser: User
  selectedConvId: string | null
  onSelectConversation: (conv: Conversation) => void
  onLogout: () => void
}

function getAvatarUrl(name: string, image?: string | null): string {
  return image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
}

function formatTime(isoString?: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export default function Sidebar({
  currentUser,
  selectedConvId,
  onSelectConversation,
  onLogout,
}: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(true)

  function loadConversations() {
    setLoading(true)
    api.getConversations(currentUser.id)
      .then(setConversations)
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadConversations()
    // Refresh every 5 seconds for live updates
    const interval = setInterval(loadConversations, 5000)
    return () => clearInterval(interval)
  }, [currentUser.id])

  function handleConversationCreated(conv: Conversation) {
    setConversations((prev) => {
      const exists = prev.find((c) => c.id === conv.id)
      if (exists) return prev
      return [conv, ...prev]
    })
    onSelectConversation(conv)
    loadConversations()
  }

  const filtered = conversations.filter((c) =>
    (c.name || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="sidebar">
      {/* Header */}
      <div className="sidebar-header">
        <div className="sidebar-header-user">
          <img
            className="sidebar-avatar"
            src={getAvatarUrl(currentUser.name, currentUser.image)}
            alt={currentUser.name}
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                `https://api.dicebear.com/7.x/initials/svg?seed=${currentUser.name}`
            }}
          />
          <span className="sidebar-username">{currentUser.name}</span>
        </div>
        <button className="sidebar-logout-btn" onClick={onLogout}>
          Logout
        </button>
      </div>

      {/* Search */}
      <div className="sidebar-search">
        <input
          className="sidebar-search-input"
          type="text"
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* New chat button */}
      <button className="new-chat-btn" onClick={() => setShowModal(true)}>
        ✏️ New Chat
      </button>

      {/* Conversation list */}
      <div className="conversation-list">
        {loading && conversations.length === 0 && (
          <div className="sidebar-empty">Loading conversations...</div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="sidebar-empty">
            {search ? 'No conversations match your search.' : 'No conversations yet. Start a new chat!'}
          </div>
        )}

        {filtered.map((conv) => (
          <div
            key={conv.id}
            className={`conversation-item ${conv.id === selectedConvId ? 'active' : ''}`}
            onClick={() => onSelectConversation(conv)}
          >
            <img
              className="conv-avatar"
              src={getAvatarUrl(conv.name, conv.image)}
              alt={conv.name}
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  `https://api.dicebear.com/7.x/initials/svg?seed=${conv.name}`
              }}
            />

            <div className="conv-info">
              <div className="conv-name">{conv.name}</div>
              <div className="conv-last-message">
                {conv.last_message?.content || 'No messages yet'}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
              <span className="conv-time">
                {formatTime(conv.last_message?.created_at)}
              </span>
              {conv.is_online && <span className="conv-online-dot" title="Online" />}
            </div>
          </div>
        ))}
      </div>

      {/* New chat modal */}
      {showModal && (
        <NewChatModal
          currentUser={currentUser}
          onClose={() => setShowModal(false)}
          onConversationCreated={handleConversationCreated}
        />
      )}
    </div>
  )
}

