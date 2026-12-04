import { useEffect, useState, useMemo } from 'react'
import { LogOut, MessageCircle, Plus, Search, Settings, X, Image as ImageIcon, Video, Mic, FileText, Ban } from 'lucide-react'
import { api } from '../services/api'
import { Conversation, User, Message, PresencePayload } from '../types'
import { getSocket } from '../services/socket'
import { getMessageKind, getMediaLabel } from '../utils/media'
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

function renderLastMessage(msg?: any) {
  if (!msg) return 'No messages yet'
  if (msg.is_deleted && msg.deleted_for_everyone) {
    return (
      <span className="media-label-inline">
        <Ban size={13} aria-hidden="true" /> This message was deleted
      </span>
    )
  }
  const kind = getMessageKind(msg)
  if (kind === 'image') {
    return (
      <span className="media-label-inline">
        <ImageIcon size={13} aria-hidden="true" /> {getMediaLabel(kind)}
      </span>
    )
  }
  if (kind === 'video') {
    return (
      <span className="media-label-inline">
        <Video size={13} aria-hidden="true" /> {getMediaLabel(kind)}
      </span>
    )
  }
  if (kind === 'audio') {
    return (
      <span className="media-label-inline">
        <Mic size={13} aria-hidden="true" /> {getMediaLabel(kind)}
      </span>
    )
  }
  if (kind === 'document') {
    return (
      <span className="media-label-inline">
        <FileText size={13} aria-hidden="true" /> {getMediaLabel(kind)}
      </span>
    )
  }
  return msg.content || 'No messages yet'
}

export default function Sidebar({
  currentUser,
  selectedConvId,
  onSelectConversation,
  onLogout,
  onUserUpdated,
}: Props) {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const saved = sessionStorage.getItem(`mino_convs_${currentUser.id}`)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [loading, setLoading] = useState(false)

  function loadConversations(isBackground = false) {
    if (!isBackground && conversations.length === 0) {
      setLoading(true)
    }
    api.getConversations(currentUser.id)
      .then((data) => {
        if (Array.isArray(data)) {
          setConversations(data)
          try {
            sessionStorage.setItem(`mino_convs_${currentUser.id}`, JSON.stringify(data))
          } catch {}
        }
      })
      .catch((err) => {
        console.error('Error fetching conversations:', err)
        // Never wipe conversations from UI on network error!
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadConversations()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadConversations(true)
      }
    }, 15000)

    const socket = getSocket()
    const handleNewMsg = (msg: Message) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === msg.conversation_id)
        if (idx === -1) {
          loadConversations(true)
          return prev
        }
        const target = prev[idx]
        const updatedConv: Conversation = {
          ...target,
          last_message: {
            id: msg.id,
            content: msg.content,
            sender_id: msg.sender_id,
            sender_name: msg.sender_name,
            message_type: msg.message_type,
            created_at: msg.created_at,
          } as any,
        }
        const next = [updatedConv, ...prev.slice(0, idx), ...prev.slice(idx + 1)]
        try {
          sessionStorage.setItem(`mino_convs_${currentUser.id}`, JSON.stringify(next))
        } catch {}
        return next
      })
    }

    const handlePresence = ({ userId, isOnline }: PresencePayload) => {
      setConversations((prev) =>
        prev.map((c) =>
          !c.is_group && c.participants?.includes(userId)
            ? { ...c, is_online: isOnline }
            : c
        )
      )
    }

    socket.on('message:new', handleNewMsg)
    socket.on('presence:update', handlePresence)

    return () => {
      clearInterval(interval)
      socket.off('message:new', handleNewMsg)
      socket.off('presence:update', handlePresence)
    }
  }, [currentUser.id])

  function handleConversationCreated(conv: Conversation) {
    setConversations((prev) => {
      const exists = prev.find((c) => c.id === conv.id)
      const updated = exists ? prev : [conv, ...prev]
      try {
        sessionStorage.setItem(`mino_convs_${currentUser.id}`, JSON.stringify(updated))
      } catch {}
      return updated
    })
    onSelectConversation(conv)
    loadConversations(true)
  }

  const filtered = useMemo(
    () =>
      conversations.filter((c) =>
        (c.name || '').toLowerCase().includes(search.toLowerCase())
      ),
    [conversations, search]
  )

  return (
    <div className="sidebar" onClick={() => setShowMenu(false)}>

      {/* ── Clean Header ── */}
      <div className="sidebar-header">
        {/* Brand only on left */}
        <div className="sidebar-brand-badge">
          <span className="sidebar-brand-icon"><MessageCircle size={18} aria-hidden="true" /></span>
          <span>mino</span>
        </div>

        {/* Actions: Search + New Chat + Avatar menu */}
        <div className="sidebar-header-actions">
          <button
            className={`sidebar-icon-btn ${showSearch ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              setShowSearch(!showSearch)
              if (showSearch) setSearch('')
            }}
            title="Search conversations"
            aria-label="Search"
          >
            {showSearch ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          </button>

          <button
            className="sidebar-icon-btn sidebar-new-chat-btn"
            onClick={() => setShowModal(true)}
            title="New chat"
            aria-label="New chat"
          >
            <Plus size={20} aria-hidden="true" />
          </button>

          {/* Avatar — single profile access */}
          <div className="sidebar-avatar-menu-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              className="sidebar-avatar-menu-btn"
              onClick={() => setShowMenu(!showMenu)}
              title="Profile & Settings"
              aria-label="Profile"
            >
              <img
                className="sidebar-avatar-sm"
                src={getAvatarUrl(currentUser.name, currentUser.image)}
                alt={currentUser.name}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${currentUser.name}`
                }}
              />
              <span className="sidebar-avatar-status-dot" />
            </button>

            {showMenu && (
              <div className="sidebar-menu-dropdown">
                <div className="sidebar-menu-user-info">
                  <strong>{currentUser.name}</strong>
                  <span>{currentUser.email}</span>
                </div>
                <div className="dropdown-divider" />
                <button
                  className="dropdown-menu-item"
                  onClick={() => { setShowMenu(false); setShowProfileModal(true) }}
                >
                  <Settings size={15} aria-hidden="true" /> Settings
                </button>
                <div className="dropdown-divider" />
                <button
                  className="dropdown-menu-item danger"
                  onClick={() => { setShowMenu(false); onLogout() }}
                >
                  <LogOut size={15} aria-hidden="true" /> Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Search bar (collapsed by default) ── */}
      {showSearch && (
        <div className="sidebar-search">
          <Search size={15} className="sidebar-search-icon" aria-hidden="true" />
          <input
            className="sidebar-search-input"
            type="text"
            aria-label="Search conversations"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          {search && (
            <button className="sidebar-search-clear" onClick={() => setSearch('')} aria-label="Clear search">
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* ── Filter chips ── */}

      {/* ── Conversation list ── */}
      <div className="conversation-list">
        {loading && conversations.length === 0 && (
          <div className="sidebar-empty">Loading…</div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="sidebar-empty">
            {search ? 'No results.' : 'No conversations yet. Tap + to start one!'}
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
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${conv.name}`
                }}
              />
              {conv.is_online && <span className="conv-online-dot" title="Online" />}
            </div>

            <div className="conv-info">
              <div className="conv-header-row">
                <div className="conv-name">{conv.name}</div>
                <span className="conv-time">{formatTime(conv.last_message?.created_at)}</span>
              </div>
              <div className="conv-footer-row">
                <div className="conv-last-message">
                  {renderLastMessage(conv.last_message)}
                </div>
                {(conv as any).unread_count > 0 && (
                  <span className="conv-unread-badge">{(conv as any).unread_count}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modals */}
      {showModal && (
        <NewChatModal
          currentUser={currentUser}
          onClose={() => setShowModal(false)}
          onConversationCreated={handleConversationCreated}
        />
      )}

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
