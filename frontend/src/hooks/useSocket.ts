import { useEffect, useRef, useState, useCallback } from 'react'
import { getSocket, joinConversation, leaveConversation, emitMarkRead, emitTypingStart, emitTypingStop } from '../services/socket'
import { Message, PresencePayload, TypingPayload, Reaction } from '../types'

interface UseConversationSocketOptions {
  conversationId: string | null
  currentUserId: string
  onNewMessage: (msg: Message) => void
  onMessageStatus: (payload: { messageId?: string; messageIds?: string[]; status: string; userId: string }) => void
  onTyping: (payload: TypingPayload) => void
  onPresence: (payload: PresencePayload) => void
  onReactions: (payload: { messageId: string; reactions: Reaction[] }) => void
  onEdited: (msg: Message) => void
  onDeleted: (payload: { messageId: string; forEveryone: boolean }) => void
}

export function useConversationSocket(opts: UseConversationSocketOptions) {
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevConvId = useRef<string | null>(null)

  useEffect(() => {
    const socket = getSocket()

    // Leave old room, join new
    if (prevConvId.current && prevConvId.current !== opts.conversationId) {
      leaveConversation(prevConvId.current)
    }
    if (opts.conversationId) {
      joinConversation(opts.conversationId)
      prevConvId.current = opts.conversationId
    }

    socket.on('message:new', opts.onNewMessage)
    socket.on('message:status', opts.onMessageStatus)
    socket.on('typing:update', opts.onTyping)
    socket.on('presence:update', opts.onPresence)
    socket.on('message:reactions', opts.onReactions)
    socket.on('message:edited', opts.onEdited)
    socket.on('message:deleted', opts.onDeleted)

    return () => {
      socket.off('message:new', opts.onNewMessage)
      socket.off('message:status', opts.onMessageStatus)
      socket.off('typing:update', opts.onTyping)
      socket.off('presence:update', opts.onPresence)
      socket.off('message:reactions', opts.onReactions)
      socket.off('message:edited', opts.onEdited)
      socket.off('message:deleted', opts.onDeleted)
    }
  }, [opts.conversationId])

  const handleTyping = useCallback((conversationId: string, isTyping: boolean) => {
    if (!conversationId) return
    if (isTyping) {
      emitTypingStart(conversationId)
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
      typingTimerRef.current = setTimeout(() => emitTypingStop(conversationId), 3000)
    } else {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
      emitTypingStop(conversationId)
    }
  }, [])

  const markRead = useCallback((conversationId: string, messageIds: string[]) => {
    if (messageIds.length) emitMarkRead(conversationId, messageIds)
  }, [])

  return { handleTyping, markRead }
}

export function useOnlineStatus(userId: string | null) {
  const [isOnline, setIsOnline] = useState(false)
  const [lastSeen, setLastSeen] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    const socket = getSocket()
    const handler = (payload: PresencePayload) => {
      if (payload.userId === userId) {
        setIsOnline(payload.isOnline)
        if (!payload.isOnline && payload.lastSeen) setLastSeen(payload.lastSeen)
      }
    }
    socket.on('presence:update', handler)
    return () => { socket.off('presence:update', handler) }
  }, [userId])

  return { isOnline, lastSeen }
}
