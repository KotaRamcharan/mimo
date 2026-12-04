import { Message, MessageType } from '../types'

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'text'

type MessageLike = Pick<Message, 'content'> & {
  message_type?: MessageType | string | null
  is_deleted?: boolean
  deleted_for_everyone?: boolean
}

const IMAGE_EXT_RE = /\.(jpeg|jpg|gif|png|webp|svg|avif|bmp|heic)($|\?)/i
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)($|\?)/i
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|opus)($|\?)/i
const DOC_EXT_RE = /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|zip|rar)($|\?)/i

export function getMessageKind(msg?: MessageLike | null): MediaKind {
  if (!msg) return 'text'
  const content = msg.content || ''
  const type = msg.message_type

  if (type === 'image' || IMAGE_EXT_RE.test(content) || content.startsWith('data:image/')) {
    return 'image'
  }
  if (type === 'video' || VIDEO_EXT_RE.test(content) || content.startsWith('data:video/')) {
    return 'video'
  }
  if (type === 'voice' || type === 'audio' || AUDIO_EXT_RE.test(content) || content.includes('/voice_')) {
    return 'audio'
  }
  if (type === 'document' || DOC_EXT_RE.test(content)) {
    return 'document'
  }

  // Fallback: Supabase media bucket URLs without clear extension default to image
  // unless caught by video/audio/doc checks above
  if (content.includes('/storage/v1/object/public/media/')) {
    return 'image'
  }

  return 'text'
}

export function getMediaLabel(kind: MediaKind): string {
  switch (kind) {
    case 'image':
      return 'Photo'
    case 'video':
      return 'Video'
    case 'audio':
      return 'Voice message'
    case 'document':
      return 'Document'
    default:
      return ''
  }
}

export function getMessagePreviewText(msg?: MessageLike | null): string {
  if (!msg) return ''
  if (msg.is_deleted && msg.deleted_for_everyone) return 'This message was deleted'
  const kind = getMessageKind(msg)
  if (kind !== 'text') return getMediaLabel(kind)
  return msg.content || ''
}
