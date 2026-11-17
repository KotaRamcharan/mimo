import { User, Conversation, Message } from '../types'

const API_BASE = '/api'

export const api = {
  // Auth
  async demoLogin(user: 'alice' | 'bob'): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Demo login failed')
    return data.user
  },

  async login(email: string, password: string): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Login failed')
    return data.user
  },

  async signup(email: string, password: string, name?: string): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Signup failed')
    return data.user
  },

  // Users
  async getUsers(excludeUserId?: string): Promise<User[]> {
    const url = excludeUserId ? `${API_BASE}/users?exclude=${excludeUserId}` : `${API_BASE}/users`
    const res = await fetch(url)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to fetch users')
    return data.users || []
  },

  async searchUserByEmail(email: string, excludeId?: string): Promise<User> {
    const url = excludeId
      ? `${API_BASE}/users/search?email=${encodeURIComponent(email)}&excludeId=${encodeURIComponent(excludeId)}`
      : `${API_BASE}/users/search?email=${encodeURIComponent(email)}`
    const res = await fetch(url)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'User not found')
    return data.user
  },

  // Conversations
  async getConversations(userId: string): Promise<Conversation[]> {
    const res = await fetch(`${API_BASE}/conversations?userId=${userId}`)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to fetch conversations')
    return data.conversations || []
  },

  async createConversation(user1Id: string, user2Id: string): Promise<Conversation> {
    const res = await fetch(`${API_BASE}/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user1Id, user2Id, isGroup: false }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to create conversation')
    return data.conversation
  },

  // Messages
  async getMessages(conversationId: string): Promise<Message[]> {
    const res = await fetch(`${API_BASE}/messages/${conversationId}`)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to fetch messages')
    return data.messages || []
  },

  async sendMessage(
    conversationId: string,
    senderId: string,
    senderName: string,
    content: string,
    messageType: 'text' | 'image' | 'video' = 'text'
  ): Promise<Message> {
    const res = await fetch(`${API_BASE}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: conversationId,
        sender_id: senderId,
        sender_name: senderName,
        content,
        message_type: messageType,
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to send message')
    return data.message
  },
}

