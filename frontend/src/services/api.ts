import { User, Conversation, Message } from '../types'

const DEFAULT_BACKEND_URL = 'https://mimo-backend-8gcp.onrender.com'
const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? `${DEFAULT_BACKEND_URL}/api` : '/api')

export const api = {
  // Auth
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

  async clerkGoogleLogin(token: string): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/clerk-google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Google login failed')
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

  async updateProfile(payload: { id: string; name?: string; about?: string; image?: string; settings?: Record<string, any> }): Promise<User> {
    const res = await fetch(`${API_BASE}/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to update profile')
    return data.user
  },

  async getSettings(userId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/users/settings/${userId}`)
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to fetch settings')
    return data.settings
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

  async uploadMedia(
    fileName: string,
    fileType: string,
    base64Data: string,
    userId?: string
  ): Promise<{ url: string; fileName: string; fileType: string; size: number }> {
    const res = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, fileType, base64Data, userId }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Upload failed')
    return data
  },

  async getCallToken(
    userId: string,
    roomId: string
  ): Promise<{ configured: boolean; appId?: number; token?: string }> {
    const res = await fetch(`${API_BASE}/calls/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, roomId }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Failed to get call token')
    return data
  },
}

