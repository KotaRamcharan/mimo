import { useState, useEffect } from 'react'
import { X, Image as ImageIcon, Video, Mic, FileText } from 'lucide-react'
import { api } from '../services/api'
import { Conversation, Message, User } from '../types'
import { sendSocketMessage } from '../services/socket'
import { getMessageKind, getMediaLabel } from '../utils/media'

interface Props {
  currentUser: User
  messageToForward: Message
  onClose: () => void
  onForwarded?: () => void
}

function getAvatarUrl(name: string, image?: string | null): string {
  return image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
}

export default function ForwardModal({ currentUser, messageToForward, onClose, onForwarded }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null)
  const [forwarding, setForwarding] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getConversations(currentUser.id)
      .then(setConversations)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [currentUser.id])

  async function handleForward() {
    if (!selectedConvId || forwarding) return
    setForwarding(true)

    const clientId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    sendSocketMessage({
      clientId,
      conversationId: selectedConvId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      content: messageToForward.content,
      messageType: messageToForward.message_type,
    }, (res) => {
      setForwarding(false)
      if (res.success) {
        onForwarded?.()
        onClose()
      } else {
        alert(res.error || 'Failed to forward message')
      }
    })
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-box forward-modal-box">
        <div className="modal-header">
          <span className="modal-title">Forward message to...</span>
          <button className="modal-close-btn" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </div>

        <div className="forward-preview">
          <span className="forward-preview-label">Preview:</span>
          {(() => {
            const kind = getMessageKind(messageToForward)
            if (kind === 'image') {
              return (
                <div className="forward-preview-media">
                  <img
                    src={messageToForward.content}
                    alt="Image preview"
                    className="forward-preview-thumb"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => { (e.target as HTMLElement).style.display = 'none' }}
                  />
                  <span className="media-label-inline">
                    <ImageIcon size={14} aria-hidden="true" /> Photo
                  </span>
                </div>
              )
            }
            if (kind === 'video') {
              return (
                <div className="forward-preview-text media-label-inline">
                  <Video size={14} aria-hidden="true" /> {getMediaLabel(kind)}
                </div>
              )
            }
            if (kind === 'audio') {
              return (
                <div className="forward-preview-text media-label-inline">
                  <Mic size={14} aria-hidden="true" /> {getMediaLabel(kind)}
                </div>
              )
            }
            if (kind === 'document') {
              return (
                <div className="forward-preview-text media-label-inline">
                  <FileText size={14} aria-hidden="true" /> {getMediaLabel(kind)}
                </div>
              )
            }
            return <div className="forward-preview-text">{messageToForward.content}</div>
          })()}
        </div>

        <div className="modal-body forward-list">
          {loading && <div className="modal-loading">Loading conversations...</div>}
          {!loading && conversations.length === 0 && (
            <div className="modal-empty">No conversations found.</div>
          )}
          {!loading && conversations.map((conv) => (
            <div
              key={conv.id}
              className={`user-list-item forward-item ${selectedConvId === conv.id ? 'selected' : ''}`}
              onClick={() => setSelectedConvId(conv.id)}
            >
              <img
                className="user-list-avatar"
                src={getAvatarUrl(conv.name, conv.image)}
                alt={conv.name}
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    `https://api.dicebear.com/7.x/initials/svg?seed=${conv.name}`
                }}
              />
              <div className="forward-item-info">
                <div className="user-list-name">{conv.name}</div>
                <div className="user-list-email">{conv.is_group ? 'Group' : 'Direct Message'}</div>
              </div>
              <input
                type="radio"
                name="forward-conv"
                checked={selectedConvId === conv.id}
                onChange={() => setSelectedConvId(conv.id)}
              />
            </div>
          ))}
        </div>

        <div className="forward-modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={handleForward}
            disabled={!selectedConvId || forwarding}
          >
            {forwarding ? 'Forwarding...' : 'Forward'}
          </button>
        </div>
      </div>
    </div>
  )
}
