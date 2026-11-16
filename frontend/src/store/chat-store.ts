import { create } from 'zustand'

export type Conversation = {
  id: string
  image?: string
  participants: string[]
  is_group: boolean
  name?: string
  group_image?: string
  group_name?: string
  admin_id?: string
  is_online?: boolean
  last_message?: {
    id: string
    conversation_id: string
    content: string
    sender_id: string
    message_type: 'text' | 'image' | 'video'
    created_at: string
  }
}

type ConversationStore = {
  selectedConversation: Conversation | null
  setSelectedConversation: (conversation: Conversation | null) => void
}

export const useConversationStore = create<ConversationStore>((set) => ({
  selectedConversation: null,
  setSelectedConversation: (conversation) => set({ selectedConversation: conversation }),
}))

export interface IMessage {
  id: string
  content: string
  created_at: string
  message_type: 'text' | 'image' | 'video'
  conversation_id: string
  sender_id: string | null
  sender_name: string | null
  sender?: {
    id: string
    image: string | null
    name: string | null
    email: string
    is_online: boolean
  }
}
