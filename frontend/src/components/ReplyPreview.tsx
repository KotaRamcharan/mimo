import { Message } from '../types'

interface Props {
  message: Message
  onCancel: () => void
}

export default function ReplyPreview({ message, onCancel }: Props) {
  return (
    <div className="reply-preview">
      <div className="reply-preview-bar" />
      <div className="reply-preview-content">
        <div className="reply-preview-name">{message.sender_name || 'Message'}</div>
        <div className="reply-preview-text">{message.content?.slice(0, 100)}</div>
      </div>
      <button className="reply-preview-cancel" onClick={onCancel}>✕</button>
    </div>
  )
}
