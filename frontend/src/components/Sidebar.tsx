import { useEffect, useState } from 'react'
import { LogOut, MessageCircle, MoreHorizontal, Search, Settings, SquarePen, X } from 'lucide-react'
import { api } from '../services/api'
import { Conversation, User } from '../types'
import NewChatModal from './NewChatModal'
import ProfileModal from './ProfileModal'

interface Props {
  currentUser: User
  selectedConvId: string | null
  onSelectConversation: (conv: Conversation) => void
  onLogout: () => void
  onUserUpdated: (user: User) => void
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
  onUserUpdated,
}: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(true)
  const [showMenu, setShowMenu] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread'>('all')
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

  const filtered = conversations.filter((c) => {
    const matchesSearch = (c.name || '').toLowerCase().includes(search.toLowerCase())
    if (!matchesSearch) return false

    if (activeFilter === 'unread') {
      return (c as any).unread_count && (c as any).unread_count > 0
    }
    return true
  })

  return (
    <div className="sidebar" onClick={() => setShowMenu(false)}>
      {/* Header */}
      <div className="sidebar-header">
        <div className="sidebar-header-left">
          <div
            className="sidebar-header-user clickable"
            onClick={() => setShowProfileModal(true)}
            title="Click to open Settings & Profile"
          >
            <img
              className="sidebar-avatar"
              src={getAvatarUrl(currentUser.name, currentUser.image)}
              alt={currentUser.name}
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${currentUser.name}`
              }}
            />
            <span className="sidebar-avatar-status-dot" />
          </div>

          <div className="sidebar-brand-badge">
            <span className="sidebar-brand-icon"><MessageCircle size={20} aria-hidden="true" /></span>
            <span>mimo.</span>
          </div>
        </div>

        <div className="sidebar-header-actions">
          <button
            className="sidebar-icon-btn"
            onClick={() => setShowModal(true)}
            title="New Chat / Add Friend"
          >
            <SquarePen size={19} aria-hidden="true" />
          </button>
          <button
            className={`sidebar-icon-btn ${showSearch ? 'active' : ''}`}
            onClick={() => {
              setShowSearch(!showSearch)
              if (showSearch) setSearch('')
            }}
            title="Search conversations"
          >
            <Search size={19} aria-hidden="true" />
          </button>
          <button
            className={`sidebar-icon-btn ${showMenu ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              setShowMenu(!showMenu)
            }}
            title="Menu"
          >
            <MoreHorizontal size={19} aria-hidden="true" />
          </button>

          {showMenu && (
            <div className="sidebar-menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button
                className="dropdown-menu-item"
                onClick={() => {
                  setShowMenu(false)
                  setShowProfileModal(true)
                }}
              >
                <Settings size={16} aria-hidden="true" /> Settings &amp; profile
              </button>
              <button
                className="dropdown-menu-item"
                onClick={() => {
                  setShowMenu(false)
                  setShowModal(true)
                }}
              >
                <SquarePen size={16} aria-hidden="true" /> New chat
              </button>
              <div className="dropdown-divider" />
              <button
                className="dropdown-menu-item danger"
                onClick={() => {
                  setShowMenu(false)
                  onLogout()
                }}
              >
                <LogOut size={16} aria-hidden="true" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="inbox-heading"><h1>Messages</h1><span>{conversations.length} conversations</span></div>
      {showSearch && (
        <div className="sidebar-search">
          <input
            className="sidebar-search-input"
            type="text"
            aria-label="Search conversations"
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          {search && (
            <button className="chat-search-clear" onClick={() => setSearch('')}><X size={16} aria-hidden="true" /></button>
          )}
        </div>
      )}

      {/* Chat filters */}
      <div className="sidebar-filters">
        <button
          className={`filter-chip ${activeFilter === 'all' ? 'active' : ''}`}
          aria-pressed={activeFilter === 'all'}
          onClick={() => setActiveFilter('all')}
        >
          All
        </button>
        <button
          className={`filter-chip ${activeFilter === 'unread' ? 'active' : ''}`}
          aria-pressed={activeFilter === 'unread'}
          onClick={() => setActiveFilter('unread')}
        >
          Unread
        </button>
      </div>

      {/* Conversation list */}
      <div className="conversation-list">
        {loading && conversations.length === 0 && (
          <div className="sidebar-empty">Loading conversations...</div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="sidebar-empty">
            {search
              ? 'No conversations match your search.'
              : activeFilter !== 'all'
                ? `No ${activeFilter} chats found.`
                : 'No conversations yet. Start a new chat!'}
          </div>
        )}

        {filtered.map((conv) => (
          <div
            key={conv.id}
            className={`conversation-item ${conv.id === selectedConvId ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`Open conversation with ${conv.name}`}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectConversation(conv) } }}
            onClick={() => onSelectConversation(conv)}
          >
            <div className="conv-avatar-wrapper">
              <img
                className="conv-avatar"
                src={getAvatarUrl(conv.name, conv.image)}
                alt={conv.name}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${conv.name}`
                }}
              />
              {conv.is_online && <span className="conv-online-dot" title="Online" />}
            </div>

            <div className="conv-info">
              <div className="conv-header-row">
                <div className="conv-name">{conv.name}</div>
                <span className="conv-time">
                  {formatTime(conv.last_message?.created_at)}
                </span>
              </div>
              <div className="conv-footer-row">
                <div className="conv-last-message">
                  {conv.last_message?.content || 'No messages yet'}
                </div>
                {(conv as any).unread_count > 0 && (
                  <span className="conv-unread-badge">{(conv as any).unread_count}</span>
                )}
              </div>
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

      {/* Settings & Profile modal */}
      {showProfileModal && (
        <ProfileModal
          currentUser={currentUser}
          onClose={() => setShowProfileModal(false)}
          onUserUpdated={onUserUpdated}
          onLogout={onLogout}
        />
      )}
    </div>
  )
}
