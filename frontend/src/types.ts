export interface User {
  id: string
  name: string
  email: string
  image?: string | null
  about?: string
  is_online?: boolean
  last_seen?: string | null
}

export interface Conversation {
  id: string
  name: string
  image?: string | null
  is_group?: boolean
  group_name?: string | null
  group_image?: string | null
  is_online?: boolean
  last_seen?: string | null
  participants: string[]
  last_message?: {
    id: string
    content: string
    sender_id: string
    sender_name?: string
    created_at: string
  } | null
}

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read'
export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'voice' | 'document'

export interface Reaction {
  emoji: string
  user_id: string
  sender_name?: string
}

export interface Message {
  id: string
  client_id?: string
  conversation_id: string
  sender_id: string
  sender_name?: string
  content: string
  message_type: MessageType
  status?: MessageStatus          // for sent messages
  reply_to_id?: string | null
  reply_to?: Pick<Message, 'id' | 'content' | 'sender_name' | 'message_type'> | null
  forwarded_from_id?: string | null
  forward_count?: number
  is_edited?: boolean
  is_deleted?: boolean
  deleted_for_everyone?: boolean
  is_starred?: boolean
  reactions?: Reaction[]
  created_at: string
  edited_at?: string | null
}

export interface TypingPayload {
  conversationId: string
  userId: string
  userName: string
  isTyping: boolean
}

export interface PresencePayload {
  userId: string
  isOnline: boolean
  lastSeen?: string
}
