import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { ArrowLeft, Video, Phone, Search, MoreVertical, X, Paperclip, Mic, Pin, Download, Trash2, Image, Image as ImageIcon, Video as VideoIcon, FileText, Check, Send, Camera } from 'lucide-react'
import { api } from '../services/api'
import { Conversation, Message, User, TypingPayload, PresencePayload, Reaction } from '../types'
import MessageBubble from './MessageBubble'
import ForwardModal from './ForwardModal'
import CallModal from './CallModal'
import CameraModal from './CameraModal'
import { useConversationSocket } from '../hooks/useSocket'
import { sendSocketMessage, emitReact, emitEdit, emitDelete, emitStar, emitPin, emitMarkRead } from '../services/socket'
import { getMessageKind, getMediaLabel, getMessagePreviewText } from '../utils/media'

interface Props {
  conversation: Conversation
  currentUser: User
  onBack?: () => void
}

function getAvatarUrl(name: string, image?: string | null): string {
  return image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
}

function formatLastSeen(isoString: string | null | undefined): string {
  if (!isoString) return 'Offline'
  const date = new Date(isoString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'Last seen just now'
  if (diffMins < 60) return `Last seen ${diffMins}m ago`
  if (diffMins < 1440) return `Last seen ${Math.floor(diffMins / 60)}h ago`
  return `Last seen ${date.toLocaleDateString()}`
}

function generateClientId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// In-memory conversation messages cache for instant (0ms) chat switching
const conversationMessagesCache = new Map<string, Message[]>()

export default function ChatWindow({ conversation, currentUser, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [inputText, setInputText] = useState('')
  const [sending, setSending] = useState(false)
  const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map())
  const [isOnline, setIsOnline] = useState(conversation.is_online ?? false)
  const [lastSeen, setLastSeen] = useState<string | null>(conversation.last_seen ?? null)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editingMessage, setEditingMessage] = useState<Message | null>(null)
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null)
  const [pinnedMessage, setPinnedMessage] = useState<Message | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [showChatMenu, setShowChatMenu] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ messageId: string; x: number; y: number } | null>(null)

  // Media, Camera & Calls state
  const [activeCall, setActiveCall] = useState<'voice' | 'video' | null>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [showCameraModal, setShowCameraModal] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [uploadingMedia, setUploadingMedia] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const initialScrollDoneRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const mediaInputRef = useRef<HTMLInputElement>(null)
  const docInputRef = useRef<HTMLInputElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recordingTimerRef = useRef<any>(null)

  // ── Draft auto-save / restore ────────────────────────────
  useEffect(() => {
    const savedDraft = localStorage.getItem(`draft_${conversation.id}`)
    setInputText(savedDraft || '')
  }, [conversation.id])

  useEffect(() => {
    if (!editingMessage) {
      if (inputText.trim()) {
        localStorage.setItem(`draft_${conversation.id}`, inputText)
      } else {
        localStorage.removeItem(`draft_${conversation.id}`)
      }
    }
  }, [inputText, conversation.id, editingMessage])

  // ── Load messages with instant cache ─────────────────────
  useEffect(() => {
    initialScrollDoneRef.current = false
    setReplyTo(null)
    setEditingMessage(null)
    setSearchQuery('')
    setShowSearch(false)

    // Instant display from cache if available (0ms delay!)
    const cached = conversationMessagesCache.get(conversation.id)
    if (cached && cached.length > 0) {
      setMessages(cached)
      setLoading(false)
      const pinned = cached.find((m) => (m as any).is_pinned)
      setPinnedMessage(pinned || null)
    } else {
      setMessages([])
      setPinnedMessage(null)
      setLoading(true)
    }

    api.getMessages(conversation.id)
      .then((msgs) => {
        setMessages(msgs)
        conversationMessagesCache.set(conversation.id, msgs)
        const pinned = msgs.find((m) => (m as any).is_pinned)
        setPinnedMessage(pinned || null)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [conversation.id])

  // Keep cache synced and auto-scroll smoothly only after initial jump
  useEffect(() => {
    if (messages.length > 0) {
      conversationMessagesCache.set(conversation.id, messages)
    }
    const behavior = initialScrollDoneRef.current ? 'smooth' : 'auto'
    bottomRef.current?.scrollIntoView({ behavior })
    if (messages.length > 0) {
      initialScrollDoneRef.current = true
    }
  }, [messages, conversation.id])

  // ── Socket listener ──────────────────────────────────────
  const { handleTyping, markRead } = useConversationSocket({
    conversationId: conversation.id,
    currentUserId: currentUser.id,

    onNewMessage: useCallback((msg: Message) => {
      setMessages((prev) => {
        if (prev.find((m) => m.id === msg.id || m.client_id === msg.client_id)) return prev
        return [...prev, msg]
      })
      if (msg.sender_id !== currentUser.id) {
        emitMarkRead(conversation.id, [msg.id])
      }
    }, [conversation.id, currentUser.id]),

    onMessageStatus: useCallback(({ messageId, messageIds, status }) => {
      const ids = messageIds || (messageId ? [messageId] : [])
      setMessages((prev) => prev.map((m) => (ids.includes(m.id) ? { ...m, status: status as any } : m)))
    }, []),

    onTyping: useCallback(({ userId, userName, isTyping }: TypingPayload) => {
      if (userId === currentUser.id) return
      setTypingUsers((prev) => {
        const next = new Map(prev)
        if (isTyping) next.set(userId, userName)
        else next.delete(userId)
        return next
      })
    }, [currentUser.id]),

    onPresence: useCallback(({ userId, isOnline: online, lastSeen: ls }: PresencePayload) => {
      const otherUserId = conversation.participants.find((p) => p !== currentUser.id)
      if (userId === otherUserId) {
        setIsOnline(online)
        if (!online && ls) setLastSeen(ls)
        else if (online) setLastSeen(null)
      }
    }, [conversation.participants, currentUser.id]),

    onReactions: useCallback(({ messageId, reactions }: { messageId: string; reactions: Reaction[] }) => {
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions } : m)))
    }, []),

    onEdited: useCallback((updated: Message) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)))
    }, []),

    onDeleted: useCallback(({ messageId, forEveryone }: { messageId: string; forEveryone: boolean }) => {
      if (forEveryone) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, is_deleted: true, deleted_for_everyone: true, content: '' }
              : m
          )
        )
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== messageId))
      }
    }, []),
  })

  // Mark all visible received messages as read
  useEffect(() => {
    const unread = messages
      .filter((m) => m.sender_id !== currentUser.id && m.status !== 'read')
      .map((m) => m.id)
    if (unread.length) {
      markRead(conversation.id, unread)
    }
  }, [messages, conversation.id, currentUser.id, markRead])

  // ── Send text ────────────────────────────────────────────
  async function handleSend() {
    const text = inputText.trim()
    if (!text || sending) return

    if (editingMessage) {
      setInputText('')
      setEditingMessage(null)
      emitEdit(editingMessage.id, conversation.id, text, (res) => {
        if (!res.success) {
          alert(res.error || 'Edit failed')
          setInputText(text)
          setEditingMessage(editingMessage)
        }
      })
      return
    }

    const clientId = generateClientId()
    const optimistic: Message = {
      id: clientId,
      client_id: clientId,
      conversation_id: conversation.id,
      sender_id: currentUser.id,
      sender_name: currentUser.name,
      content: text,
      message_type: 'text',
      status: 'pending',
      reply_to_id: replyTo?.id || null,
      reply_to: replyTo ? {
        id: replyTo.id,
        content: replyTo.content,
        sender_name: replyTo.sender_name,
        message_type: replyTo.message_type,
      } : null,
      reactions: [],
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimistic])
    setInputText('')
    setReplyTo(null)
    setSending(true)
    handleTyping(conversation.id, false)
    localStorage.removeItem(`draft_${conversation.id}`)

    sendSocketMessage(
      {
        clientId,
        conversationId: conversation.id,
        senderId: currentUser.id,
        senderName: currentUser.name,
        content: text,
        messageType: 'text',
        replyToId: replyTo?.id || null,
      },
      (res) => {
        setSending(false)
        if (res.success && res.message) {
          setMessages((prev) =>
            prev.map((m) => (m.client_id === clientId ? { ...res.message!, status: res.status as any } : m))
          )
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.client_id === clientId ? { ...m, status: 'pending' } : m))
          )
          if (res.error) console.error('Send failed:', res.error)
        }
      }
    )
  }

  // ── Shared file upload helper (used by picker + camera) ──
  async function uploadAndSendFile(file: File) {
    setShowAttachMenu(false)
    setUploadingMedia(true)

    let msgType: 'image' | 'video' | 'audio' | 'document' = 'document'
    if (file.type.startsWith('image/')) msgType = 'image'
    else if (file.type.startsWith('video/')) msgType = 'video'
    else if (file.type.startsWith('audio/')) msgType = 'audio'

    const clientId = generateClientId()
    const previewUrl = (msgType === 'image' || msgType === 'video') ? URL.createObjectURL(file) : ''

    if (previewUrl) {
      const optimistic: Message = {
        id: clientId,
        client_id: clientId,
        conversation_id: conversation.id,
        sender_id: currentUser.id,
        sender_name: currentUser.name,
        content: previewUrl,
        message_type: msgType,
        status: 'pending',
        reactions: [],
        created_at: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, optimistic])
    }

    try {
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          const base64 = reader.result as string
          const uploadRes = await api.uploadMedia(file.name, file.type, base64, currentUser.id)

          if (!previewUrl) {
            const optimistic: Message = {
              id: clientId,
              client_id: clientId,
              conversation_id: conversation.id,
              sender_id: currentUser.id,
              sender_name: currentUser.name,
              content: uploadRes.url,
              message_type: msgType,
              status: 'pending',
              reactions: [],
              created_at: new Date().toISOString(),
            }
            setMessages((prev) => [...prev, optimistic])
          }

          sendSocketMessage(
            {
              clientId,
              conversationId: conversation.id,
              senderId: currentUser.id,
              senderName: currentUser.name,
              content: uploadRes.url,
              messageType: msgType,
            },
            (res) => {
              if (res.success && res.message) {
                setMessages((prev) =>
                  prev.map((m) => (m.client_id === clientId ? { ...res.message!, status: res.status as any } : m))
                )
              }
              if (previewUrl) URL.revokeObjectURL(previewUrl)
            }
          )
        } catch (err: any) {
          if (previewUrl) {
            setMessages((prev) => prev.filter((m) => m.client_id !== clientId))
            URL.revokeObjectURL(previewUrl)
          }
          alert('Upload failed: ' + err.message)
        } finally {
          setUploadingMedia(false)
        }
      }
      reader.readAsDataURL(file)
    } catch (err: any) {
      if (previewUrl) {
        setMessages((prev) => prev.filter((m) => m.client_id !== clientId))
        URL.revokeObjectURL(previewUrl)
      }
      alert('Upload failed: ' + err.message)
      setUploadingMedia(false)
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    uploadAndSendFile(file)
  }

  // ── Voice recording handling ─────────────────────────────
  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunksRef.current = []
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }

      recorder.start()
      setIsRecording(true)
      setRecordingSeconds(0)
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1)
      }, 1000)
    } catch (err: any) {
      alert('Microphone access denied or not supported in this browser.')
    }
  }

  function cancelRecording() {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop())
      mediaRecorderRef.current = null
    }
    setIsRecording(false)
    setRecordingSeconds(0)
    audioChunksRef.current = []
  }

  async function stopAndSendVoice() {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
    if (!mediaRecorderRef.current) return

    const recorder = mediaRecorderRef.current
    recorder.onstop = async () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
      recorder.stream.getTracks().forEach((t) => t.stop())
      mediaRecorderRef.current = null
      setIsRecording(false)
      setRecordingSeconds(0)

      if (audioBlob.size < 500) return

      setUploadingMedia(true)
      try {
        const reader = new FileReader()
        reader.onload = async () => {
          const base64 = reader.result as string
          const uploadRes = await api.uploadMedia(`voice_${Date.now()}.webm`, 'audio/webm', base64, currentUser.id)

          const clientId = generateClientId()
          const optimistic: Message = {
            id: clientId,
            client_id: clientId,
            conversation_id: conversation.id,
            sender_id: currentUser.id,
            sender_name: currentUser.name,
            content: uploadRes.url,
            message_type: 'voice',
            status: 'pending',
            reactions: [],
            created_at: new Date().toISOString(),
          }

          setMessages((prev) => [...prev, optimistic])

          sendSocketMessage(
            {
              clientId,
              conversationId: conversation.id,
              senderId: currentUser.id,
              senderName: currentUser.name,
              content: uploadRes.url,
              messageType: 'voice',
            },
            (res) => {
              if (res.success && res.message) {
                setMessages((prev) =>
                  prev.map((m) => (m.client_id === clientId ? { ...res.message!, status: res.status as any } : m))
                )
              }
            }
          )
          setUploadingMedia(false)
        }
        reader.readAsDataURL(audioBlob)
      } catch (err: any) {
        alert('Voice upload failed: ' + err.message)
        setUploadingMedia(false)
      }
    }

    recorder.stop()
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    } else if (e.key === 'Escape') {
      setReplyTo(null)
      setEditingMessage(null)
      setShowSearch(false)
      setShowAttachMenu(false)
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setInputText(e.target.value)
    if (e.target.value) handleTyping(conversation.id, true)
    else handleTyping(conversation.id, false)
  }

  function handleReply(msg: Message) {
    setReplyTo(msg)
    setEditingMessage(null)
    inputRef.current?.focus()
  }

  function handleEditStart(msg: Message) {
    setEditingMessage(msg)
    setReplyTo(null)
    setInputText(msg.content)
    inputRef.current?.focus()
  }

  function handleDeleteMessage(msg: Message, forEveryone: boolean) {
    emitDelete(msg.id, conversation.id, forEveryone, (res) => {
      if (!res.success) alert(res.error || 'Delete failed')
    })
    setContextMenu(null)
  }

  function handleReact(messageId: string, emoji: string) {
    emitReact(messageId, conversation.id, emoji)
    setContextMenu(null)
  }

  function handleStar(msg: Message) {
    const nextStar = !msg.is_starred
    emitStar(msg.id, nextStar, (res) => {
      if (res?.success) {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, is_starred: nextStar } : m)))
      }
    })
    setContextMenu(null)
  }

  function handlePin(msg: Message) {
    const nextPin = pinnedMessage?.id !== msg.id
    emitPin(msg.id, conversation.id, nextPin, (res) => {
      if (res?.success) {
        setPinnedMessage(nextPin ? msg : null)
      }
    })
    setContextMenu(null)
  }

  function handleExportChat() {
    setShowChatMenu(false)
    const transcript = messages
      .map((m) => {
        const kind = getMessageKind(m)
        const body = kind === 'text' ? m.content : `[${getMediaLabel(kind)}]`
        return `[${new Date(m.created_at).toLocaleString()}] ${m.sender_name || 'User'}: ${body}`
      })
      .join('\n')
    const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Mino_Chat_${conversation.name.replace(/[^a-zA-Z0-9]/g, '_')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleClearChat() {
    setShowChatMenu(false)
    if (confirm('Are you sure you want to clear messages from this view?')) {
      setMessages([])
    }
  }

  const typingText =
    typingUsers.size === 1
      ? `${[...typingUsers.values()][0]} is typing...`
      : typingUsers.size > 1
      ? 'Several people are typing...'
      : null

  const statusText = isOnline ? 'Online' : formatLastSeen(lastSeen)

  const displayedMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return messages
    return messages.filter((m) => {
      const kind = getMessageKind(m)
      if (kind !== 'text') {
        return getMediaLabel(kind).toLowerCase().includes(q)
      }
      return m.content?.toLowerCase().includes(q)
    })
  }, [messages, searchQuery])

  return (
    <div
      className="chat-window"
      onClick={() => {
        setContextMenu(null)
        setShowChatMenu(false)
        setShowAttachMenu(false)
      }}
    >
      {/* Header */}
      <div className="chat-header">
        {onBack && (
          <button className="chat-back-btn" onClick={onBack}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        )}
        <img
          className="chat-header-avatar"
          src={getAvatarUrl(conversation.name, conversation.image)}
          alt={conversation.name}
          onError={(e) => {
            (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/initials/svg?seed=${conversation.name}`
          }}
        />
        <div className="chat-header-info">
          <div className="chat-header-name">{conversation.name}</div>
          <div className={`chat-header-status ${isOnline ? 'online' : ''}`}>
            {typingText || statusText}
          </div>
        </div>

        {/* Call, Search, Menu */}
        <div className="chat-header-actions">
          <button
            className="chat-header-icon-btn"
            onClick={() => setActiveCall('video')}
            title="Video call"
          >
            <Video size={18} aria-hidden="true" />
          </button>
          <button
            className="chat-header-icon-btn"
            onClick={() => setActiveCall('voice')}
            title="Voice call"
          >
            <Phone size={18} aria-hidden="true" />
          </button>
          <button
            className={`chat-header-icon-btn ${showSearch ? 'active' : ''}`}
            onClick={() => setShowSearch(!showSearch)}
            title="Search in chat"
          >
            <Search size={18} aria-hidden="true" />
          </button>
          <button
            className={`chat-header-icon-btn ${showChatMenu ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation()
              setShowChatMenu(!showChatMenu)
            }}
            title="Chat options"
          >
            <MoreVertical size={18} aria-hidden="true" />
          </button>

          {showChatMenu && (
            <div className="chat-menu-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="dropdown-menu-item" onClick={handleExportChat}>
                <Download size={16} aria-hidden="true" /> Export chat
              </button>
              <button className="dropdown-menu-item danger" onClick={handleClearChat}>
                <Trash2 size={16} aria-hidden="true" /> Clear messages
              </button>
            </div>
          )}
        </div>
      </div>

      {/* In-chat search bar */}
      {showSearch && (
        <div className="chat-search-bar">
          <input
            className="chat-search-input"
            type="text"
            placeholder="Search messages..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          {searchQuery && (
            <button className="chat-search-clear" onClick={() => setSearchQuery('')}><X size={16} aria-hidden="true" /></button>
          )}
        </div>
      )}

      {/* Pinned message banner */}
      {pinnedMessage && (() => {
        const pinnedKind = getMessageKind(pinnedMessage)
        return (
          <div className="pinned-message-banner">
            <div className="pinned-icon"><Pin size={15} aria-hidden="true" /></div>
            {pinnedKind === 'image' && (
              <img
                src={pinnedMessage.content}
                alt="Pinned photo"
                className="pinned-thumbnail"
                loading="lazy"
                decoding="async"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none' }}
              />
            )}
            <div className="pinned-info">
              <span className="pinned-label">Pinned Message</span>
              <span className="pinned-text">
                {pinnedKind === 'image' ? (
                  <span className="media-label-inline"><ImageIcon size={13} aria-hidden="true" /> Photo</span>
                ) : pinnedKind === 'video' ? (
                  <span className="media-label-inline"><VideoIcon size={13} aria-hidden="true" /> Video</span>
                ) : pinnedKind === 'audio' ? (
                  <span className="media-label-inline"><Mic size={13} aria-hidden="true" /> Voice message</span>
                ) : pinnedKind === 'document' ? (
                  <span className="media-label-inline"><FileText size={13} aria-hidden="true" /> Document</span>
                ) : (
                  getMessagePreviewText(pinnedMessage)
                )}
              </span>
            </div>
            <button className="pinned-unpin-btn" onClick={() => handlePin(pinnedMessage)} title="Unpin"><X size={16} aria-hidden="true" /></button>
          </div>
        )
      })()}

      {/* Messages */}
      <div className="messages-area">
        {loading && <div className="messages-loading">Loading messages...</div>}
        {!loading && displayedMessages.length === 0 && (
          <div className="messages-empty">
            {searchQuery ? 'No messages match your search.' : 'No messages yet. Say hello.'}
          </div>
        )}
        {displayedMessages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            currentUser={currentUser}
            onReply={handleReply}
            onEdit={handleEditStart}
            onDelete={handleDeleteMessage}
            onReact={handleReact}
            onStar={handleStar}
            onPin={handlePin}
            onForward={(m) => setForwardMessage(m)}
            showContextMenu={contextMenu?.messageId === msg.id}
            onContextMenu={(x, y) => setContextMenu({ messageId: msg.id, x, y })}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Reply / Edit banner */}
      {(replyTo || editingMessage) && (() => {
        const target = editingMessage || replyTo
        const content = target?.content || ''
        const kind = getMessageKind(target)

        return (
          <div className="reply-edit-banner">
            <div className="reply-edit-left">
              {kind === 'image' && (
                <img
                  src={content}
                  alt="Preview"
                  className="reply-edit-thumbnail"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none'
                  }}
                />
              )}
              <div className="reply-edit-info">
                <span className="reply-edit-label">
                  {editingMessage ? 'Editing message' : `Replying to ${replyTo?.sender_name || 'message'}`}
                </span>
                <span className="reply-edit-content">
                  {kind === 'image' ? (
                    <span className="media-label-inline"><ImageIcon size={13} aria-hidden="true" /> Photo</span>
                  ) : kind === 'video' ? (
                    <span className="media-label-inline"><VideoIcon size={13} aria-hidden="true" /> Video</span>
                  ) : kind === 'audio' ? (
                    <span className="media-label-inline"><Mic size={13} aria-hidden="true" /> Voice message</span>
                  ) : kind === 'document' ? (
                    <span className="media-label-inline"><FileText size={13} aria-hidden="true" /> Document</span>
                  ) : (
                    <>
                      {content.slice(0, 60)}
                      {content.length > 60 ? '…' : ''}
                    </>
                  )}
                </span>
              </div>
            </div>
            <button
              className="reply-edit-cancel"
              onClick={() => {
                setReplyTo(null)
                setEditingMessage(null)
                setInputText('')
              }}
              aria-label="Cancel"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )
      })()}

      {/* Input or Voice Recording Bar */}
      {isRecording ? (
        <div className="message-recording-bar">
          <div className="recording-indicator">
            <span className="recording-dot" aria-hidden="true" />
            <span className="recording-time">
              Recording {Math.floor(recordingSeconds / 60)}:{recordingSeconds % 60 < 10 ? '0' : ''}{recordingSeconds % 60}
            </span>
          </div>
          <button className="recording-cancel-btn" onClick={cancelRecording} title="Cancel recording">
            Discard
          </button>
          <button className="recording-send-btn" onClick={stopAndSendVoice} title="Send voice note">
            Send
          </button>
        </div>
      ) : (
        <div className="message-input-bar">
          {/* Attachment button & popup */}
          <div className="attachment-wrapper">
            <button
              className={`message-attach-btn ${showAttachMenu ? 'active' : ''}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setShowAttachMenu(!showAttachMenu)
              }}
              title="Attach photo, video or document"
            >
              <Paperclip size={20} aria-hidden="true" />
            </button>

            {showAttachMenu && (
              <div className="attachment-dropdown" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="attachment-item"
                  onClick={() => {
                    setShowAttachMenu(false)
                    setShowCameraModal(true)
                  }}
                >
                  <Camera size={16} aria-hidden="true" /> Camera
                </button>
                <button
                  type="button"
                  className="attachment-item"
                  onClick={() => mediaInputRef.current?.click()}
                >
                  <Image size={16} aria-hidden="true" /> Photos &amp; videos
                </button>
                <button
                  type="button"
                  className="attachment-item"
                  onClick={() => docInputRef.current?.click()}
                >
                  <FileText size={16} aria-hidden="true" /> Document
                </button>
              </div>
            )}
          </div>

          {/* Hidden file inputs */}
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,video/*,audio/*"
            className="hidden-file-input"
            onChange={handleFileSelect}
          />
          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,.zip"
            className="hidden-file-input"
            onChange={handleFileSelect}
          />

          <input
            ref={inputRef}
            className="message-input-field"
            type="text"
            placeholder={
              uploadingMedia
                ? 'Uploading file...'
                : editingMessage
                ? 'Edit message...'
                : 'Type a message... (*bold*, _italic_, ~strike~, `code`)'
            }
            value={inputText}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={sending || uploadingMedia}
            autoFocus
          />

          {inputText.trim() || editingMessage ? (
            <button
              className="message-send-btn"
              onClick={handleSend}
              disabled={!inputText.trim()}
              title={editingMessage ? 'Save' : 'Send'}
            >
              {editingMessage ? <Check size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
            </button>
          ) : (
            <button
              className="message-mic-btn"
              type="button"
              onClick={startRecording}
              title="Click to record voice note"
            >
              <Mic size={20} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Forward Modal */}
      {forwardMessage && (
        <ForwardModal
          currentUser={currentUser}
          messageToForward={forwardMessage}
          onClose={() => setForwardMessage(null)}
          onForwarded={() => {
            setForwardMessage(null)
          }}
        />
      )}

      {/* Camera Modal */}
      {showCameraModal && (
        <CameraModal
          onCapture={uploadAndSendFile}
          onClose={() => setShowCameraModal(false)}
        />
      )}

      {/* Call Modal */}
      {activeCall && (
        <CallModal
          conversation={conversation}
          currentUser={currentUser}
          callType={activeCall}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  )
}
