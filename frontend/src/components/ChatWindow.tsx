import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { Conversation, Message, User } from '../types'
import MessageBubble from './MessageBubble'

interface Props {
  conversation: Conversation
  currentUser: User
  onBack?: () => void
}

function getAvatarUrl(name: string, image?: string | null): string {
  return image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
}

export default function ChatWindow({ conversation, currentUser, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [inputText, setInputText] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Load messages when conversation changes
  useEffect(() => {
    setLoading(true)
    setMessages([])

    api.getMessages(conversation.id)
      .then(setMessages)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [conversation.id])

  // Scroll to bottom whenever messages update
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend() {
    const text = inputText.trim()
    if (!text || sending) return

    setSending(true)
    setInputText('')

    try {
      const newMsg = await api.sendMessage(
        conversation.id,
        currentUser.id,
        currentUser.name,
        text
      )
      setMessages((prev) => [...prev, newMsg])
    } catch (err: any) {
      alert('Failed to send: ' + (err.message || 'Unknown error'))
      setInputText(text) // restore on failure
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="chat-window">
      {/* Header */}
      <div className="chat-header">
        {onBack && (
          <button className="chat-back-btn" onClick={onBack} title="Back to chats">
            ←
          </button>
        )}
        <img
          className="chat-header-avatar"
          src={getAvatarUrl(conversation.name, conversation.image)}
          alt={conversation.name}
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              `https://api.dicebear.com/7.x/initials/svg?seed=${conversation.name}`
          }}
        />
        <div className="chat-header-info">
          <div className="chat-header-name">{conversation.name}</div>
          <div className={`chat-header-status ${conversation.is_online ? 'online' : ''}`}>
            {conversation.is_online ? 'Online' : 'Offline'}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="messages-area">
        {loading && <div className="messages-loading">Loading messages...</div>}

        {!loading && messages.length === 0 && (
          <div className="messages-empty">
            No messages yet. Say hello! 👋
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            currentUser={currentUser}
          />
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="message-input-bar">
        <input
          className="message-input-field"
          type="text"
          placeholder="Type a message..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={sending}
          autoFocus
        />
        <button
          className="message-send-btn"
          onClick={handleSend}
          disabled={sending || !inputText.trim()}
          title="Send"
        >
          ➤
        </button>
      </div>
    </div>
  )
}

