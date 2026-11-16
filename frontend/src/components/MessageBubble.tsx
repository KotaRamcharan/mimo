import { Message, User } from '../types'

interface Props {
  message: Message
  currentUser: User
}

function formatTime(isoString: string): string {
  const date = new Date(isoString)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function MessageBubble({ message, currentUser }: Props) {
  const isSent = message.sender_id === currentUser.id
  const bubbleClass = `message-bubble ${isSent ? 'sent' : 'received'}`
  const wrapperClass = `message-bubble-wrapper ${isSent ? 'sent' : 'received'}`

  return (
    <div className={wrapperClass}>
      <div className={bubbleClass}>
        {!isSent && message.sender_name && (
          <div className="message-sender-name">{message.sender_name}</div>
        )}
        <div className="message-text">{message.content}</div>
        <div className="message-time">{formatTime(message.created_at)}</div>
      </div>
    </div>
  )
}

