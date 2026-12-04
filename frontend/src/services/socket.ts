import { io, Socket } from 'socket.io-client'
import { Message, TypingPayload, PresencePayload } from '../types'

const DEFAULT_BACKEND_URL = 'https://mimo-backend-8gcp.onrender.com'
const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || (import.meta.env.PROD ? DEFAULT_BACKEND_URL : 'http://localhost:5000')

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 400,
      reconnectionDelayMax: 2500,
      timeout: 10000,
    })
  }
  return socket
}

export function connectSocket(userId: string, userName: string) {
  const s = getSocket()
  s.auth = { userId, userName }
  if (!s.connected) s.connect()
  return s
}

export function disconnectSocket() {
  socket?.disconnect()
  socket = null
}

// ── Helpers ──────────────────────────────────────────────────
export function joinConversation(conversationId: string) {
  getSocket().emit('conversation:join', conversationId)
}

export function leaveConversation(conversationId: string) {
  getSocket().emit('conversation:leave', conversationId)
}

export function emitTypingStart(conversationId: string) {
  getSocket().emit('typing:start', { conversationId })
}

export function emitTypingStop(conversationId: string) {
  getSocket().emit('typing:stop', { conversationId })
}

export function emitMarkRead(conversationId: string, messageIds: string[]) {
  getSocket().emit('message:read', { conversationId, messageIds })
}

export function emitReact(messageId: string, conversationId: string, emoji: string) {
  getSocket().emit('message:react', { messageId, conversationId, emoji })
}

export function emitEdit(
  messageId: string,
  conversationId: string,
  content: string,
  cb: (res: { success: boolean; message?: Message; error?: string }) => void
) {
  getSocket().emit('message:edit', { messageId, conversationId, content }, cb)
}

export function emitDelete(
  messageId: string,
  conversationId: string,
  forEveryone: boolean,
  cb: (res: { success: boolean; error?: string }) => void
) {
  getSocket().emit('message:delete', { messageId, conversationId, forEveryone }, cb)
}

export function emitStar(
  messageId: string,
  isStarred: boolean,
  cb?: (res: { success: boolean; isStarred?: boolean; error?: string }) => void
) {
  getSocket().emit('message:star', { messageId, isStarred }, cb)
}

export function emitPin(
  messageId: string,
  conversationId: string,
  isPinned: boolean,
  cb?: (res: { success: boolean; error?: string }) => void
) {
  getSocket().emit('message:pin', { messageId, conversationId, isPinned }, cb)
}

export function sendSocketMessage(
  payload: {
    clientId: string
    conversationId: string
    senderId: string
    senderName: string
    content: string
    messageType?: string
    replyToId?: string | null
  },
  cb: (res: { success: boolean; message?: Message; status?: string; error?: string }) => void
) {
  getSocket().emit('message:send', payload, cb)
}

export function emitCallInvite(payload: {
  conversationId: string
  roomId: string
  callType: 'voice' | 'video'
  callerName: string
  callerImage?: string | null
  calleeIds: string[]
  conversationName?: string
}) {
  getSocket().emit('call:invite', payload)
}

export function emitCallAccept(callerId: string, roomId: string, callType: 'voice' | 'video') {
  getSocket().emit('call:accept', { callerId, roomId, callType })
}

export function emitCallReject(callerId: string, roomId: string) {
  getSocket().emit('call:reject', { callerId, roomId })
}

export function emitCallCancel(calleeIds: string[], roomId: string) {
  getSocket().emit('call:cancel', { calleeIds, roomId })
}

export function emitCallEnd(conversationId: string, roomId: string) {
  getSocket().emit('call:end', { conversationId, roomId })
}
