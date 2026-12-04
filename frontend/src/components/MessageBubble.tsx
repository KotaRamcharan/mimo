import { useState, memo } from 'react'
import { Check, CheckCheck, FileText, Download, Star, Smile, Reply, MoreVertical, Pin, Pencil, Copy, Trash2, Image as ImageIcon, Video, Mic } from 'lucide-react'
import { Message, User, Reaction } from '../types'
import VoicePlayer from './VoicePlayer'
import { getMessageKind } from '../utils/media'

interface Props {
  message: Message
  currentUser: User
  onReply: (msg: Message) => void
  onEdit: (msg: Message) => void
  onDelete: (msg: Message, forEveryone: boolean) => void
  onReact: (messageId: string, emoji: string) => void
  onStar?: (msg: Message) => void
  onPin?: (msg: Message) => void
  onForward?: (msg: Message) => void
  showContextMenu: boolean
  onContextMenu: (x: number, y: number) => void
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

function formatTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function DeliveryTick({ status }: { status?: string }) {
  if (!status || status === 'pending') return <span className="tick tick-pending">⏱</span>
  if (status === 'sent') return <Check className="tick tick-sent" size={14} aria-label="Sent" />
  if (status === 'delivered') return <CheckCheck className="tick tick-delivered" size={14} aria-label="Delivered" />
  if (status === 'read') return <CheckCheck className="tick tick-read" size={14} aria-label="Read" />
  return null
}

function renderFormattedText(text: string) {
  if (!text) return ''
  // Split by code blocks or tokens
  const parts = text.split(/(\*[^*]+\*|_[^_]+_|~[^~]+~|`[^`]+`)/g)
  return parts.map((part, index) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <strong key={index}>{part.slice(1, -1)}</strong>
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>
    }
    if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
      return <del key={index}>{part.slice(1, -1)}</del>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={index} className="inline-code">{part.slice(1, -1)}</code>
    }
    return part
  })
}

function MessageBubble({
  message,
  currentUser,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onStar,
  onPin,
  onForward,
  showContextMenu,
  onContextMenu,
}: Props) {
  const isSent = message.sender_id === currentUser.id
  const [showReactionPicker, setShowReactionPicker] = useState(false)

  if (message.is_deleted && message.deleted_for_everyone) {
    return (
      <div className={`message-bubble-wrapper ${isSent ? 'sent' : 'received'}`}>
        <div className={`message-bubble ${isSent ? 'sent' : 'received'} message-deleted`}>
          <span className="message-deleted-text">This message was deleted</span>
        </div>
      </div>
    )
  }

  function handleLongPress(e: React.MouseEvent) {
    e.preventDefault()
    onContextMenu(e.clientX, e.clientY)
  }

  const reactionGroups = (message.reactions || []).reduce<Record<string, Reaction[]>>((acc, r) => {
    acc[r.emoji] = acc[r.emoji] || []
    acc[r.emoji].push(r)
    return acc
  }, {})
  const myReaction = message.reactions?.find((r) => r.user_id === currentUser.id)?.emoji
  const msgKind = getMessageKind(message)

  return (
    <div id={`msg-${message.id}`} className={`message-bubble-wrapper ${isSent ? 'sent' : 'received'}`}>
      <div
        className={`message-bubble ${isSent ? 'sent' : 'received'}${message.is_edited ? ' edited' : ''}`}
        onContextMenu={handleLongPress}
      >
        {/* Reply context */}
        {message.reply_to && (() => {
          const content = message.reply_to.content || ''
          const replyKind = getMessageKind(message.reply_to)

          return (
            <div
              className="message-reply-context"
              onClick={() => {
                if (message.reply_to?.id) {
                  document.getElementById(`msg-${message.reply_to.id}`)?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  })
                }
              }}
              title="Click to jump to message"
            >
              <div className="reply-context-info">
                <span className="reply-context-name">{message.reply_to.sender_name || 'Message'}</span>
                {replyKind === 'image' ? (
                  <span className="reply-context-media-label">
                    <ImageIcon size={13} aria-hidden="true" /> Photo
                  </span>
                ) : replyKind === 'video' ? (
                  <span className="reply-context-media-label">
                    <Video size={13} aria-hidden="true" /> Video
                  </span>
                ) : replyKind === 'audio' ? (
                  <span className="reply-context-media-label">
                    <Mic size={13} aria-hidden="true" /> Voice message
                  </span>
                ) : replyKind === 'document' ? (
                  <span className="reply-context-media-label">
                    <FileText size={13} aria-hidden="true" /> Document
                  </span>
                ) : (
                  <span className="reply-context-text">{content.slice(0, 80)}</span>
                )}
              </div>
              {replyKind === 'image' && (
                <img
                  src={content}
                  alt="Photo preview"
                  className="reply-context-thumbnail"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none'
                  }}
                />
              )}
            </div>
          )
        })()}

        {/* Sender name in groups */}
        {!isSent && message.sender_name && (
          <div className="message-sender-name">{message.sender_name}</div>
        )}

        {/* Forwarded label */}
        {(message.forward_count ?? 0) > 0 && (
          <div className="message-forwarded-label">↗ Forwarded</div>
        )}

        {/* Content */}
        {msgKind === 'image' ? (
          <div className="bubble-media-container">
            <img
              src={message.content}
              alt="Shared photo"
              className="bubble-media-img"
              loading="lazy"
              decoding="async"
              onClick={() => window.open(message.content, '_blank', 'noopener,noreferrer')}
            />
          </div>
        ) : msgKind === 'video' ? (
          <div className="bubble-media-container">
            <video src={message.content} controls preload="metadata" className="bubble-media-video" />
          </div>
        ) : msgKind === 'audio' ? (
          <VoicePlayer audioUrl={message.content} />
        ) : msgKind === 'document' ? (
          <a
            href={message.content}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="bubble-document-card"
          >
            <span className="doc-icon"><FileText size={26} aria-hidden="true" /></span>
            <div className="doc-info">
              <span className="doc-title">{decodeURIComponent(message.content.split('/').pop() || 'Document')}</span>
              <span className="doc-sub">Click to download</span>
            </div>
            <span className="doc-download-icon"><Download size={18} aria-hidden="true" /></span>
          </a>
        ) : (
          <div className="message-text">{renderFormattedText(message.content)}</div>
        )}

        {/* Footer: time + edited + star + ticks */}
        <div className="message-footer">
          {message.is_starred && <span className="message-star-icon" title="Starred"><Star size={12} fill="currentColor" aria-hidden="true" /></span>}
          {message.is_edited && <span className="message-edited-label">edited</span>}
          <span className="message-time">{formatTime(message.created_at)}</span>
          {isSent && <DeliveryTick status={message.status} />}
        </div>

        {/* Reactions bar */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className="reactions-bar">
            {Object.entries(reactionGroups).map(([emoji, users]) => (
              <button
                key={emoji}
                className={`reaction-chip${myReaction === emoji ? ' mine' : ''}`}
                onClick={() => onReact(message.id, myReaction === emoji ? '' : emoji)}
                title={users.map((u) => u.sender_name).join(', ')}
              >
                {emoji} {users.length > 1 ? users.length : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick action buttons */}
      <div className={`message-actions ${isSent ? 'actions-sent' : 'actions-received'}`}>
        <button className="action-btn" onClick={() => setShowReactionPicker(!showReactionPicker)} title="React" aria-label="React"><Smile size={16} aria-hidden="true" /></button>
        <button className="action-btn" onClick={() => onReply(message)} title="Reply" aria-label="Reply"><Reply size={16} aria-hidden="true" /></button>
        {onForward && (
          <button className="action-btn" onClick={() => onForward(message)} title="Forward">↗</button>
        )}
        <button className="action-btn" onClick={handleLongPress} title="More" aria-label="More options"><MoreVertical size={16} aria-hidden="true" /></button>
      </div>

      {/* Reaction picker */}
      {showReactionPicker && (
        <div className={`reaction-picker ${isSent ? 'picker-sent' : 'picker-received'}`}>
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              className={`reaction-picker-btn${myReaction === emoji ? ' selected' : ''}`}
              onClick={() => {
                onReact(message.id, myReaction === emoji ? '' : emoji)
                setShowReactionPicker(false)
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Context menu */}
      {showContextMenu && (
        <div className={`context-menu ${isSent ? 'menu-sent' : 'menu-received'}`} onClick={(e) => e.stopPropagation()}>
          <button className="context-menu-item" onClick={() => onReply(message)}><Reply size={15} aria-hidden="true" /> Reply</button>
          {onForward && (
            <button className="context-menu-item" onClick={() => onForward(message)}>↗ Forward</button>
          )}
          {onStar && (
            <button className="context-menu-item" onClick={() => onStar(message)}>
              <Star size={15} aria-hidden="true" /> {message.is_starred ? 'Unstar' : 'Star'}
            </button>
          )}
          {onPin && (
            <button className="context-menu-item" onClick={() => onPin(message)}><Pin size={15} aria-hidden="true" /> Pin</button>
          )}
          {isSent && msgKind === 'text' && (
            <button className="context-menu-item" onClick={() => onEdit(message)}><Pencil size={15} aria-hidden="true" /> Edit</button>
          )}
          {msgKind === 'text' && (
            <button
              className="context-menu-item"
              onClick={() => {
                navigator.clipboard.writeText(message.content)
              }}
            >
              <Copy size={15} aria-hidden="true" /> Copy
            </button>
          )}
          {isSent && (
            <button className="context-menu-item danger" onClick={() => onDelete(message, true)}>
              <Trash2 size={15} aria-hidden="true" /> Delete for everyone
            </button>
          )}
          <button className="context-menu-item danger" onClick={() => onDelete(message, false)}>
            <Trash2 size={15} aria-hidden="true" /> Delete for me
          </button>
        </div>
      )}
    </div>
  )
}

export default memo(MessageBubble)
