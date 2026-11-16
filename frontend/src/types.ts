export interface User {
  id: string
  name: string
  email: string
  image?: string | null
  is_online?: boolean
}

export interface Conversation {
  id: string
  name: string
  image?: string | null
  is_group?: boolean
  group_name?: string | null
  group_image?: string | null
  is_online?: boolean
  participants: string[]
  last_message?: {
    id: string
    content: string
    sender_id: string
    sender_name?: string
    created_at: string
  } | null
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  sender_name?: string
  content: string
  message_type: 'text' | 'image' | 'video'
  created_at: string
}

