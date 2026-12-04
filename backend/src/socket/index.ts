import { Server as SocketServer, Socket } from 'socket.io'
import { supabaseAdmin } from '../config.js'

interface UserSocket {
  userId: string
  userName: string
}

// Track userId -> Set of socketIds (user can have multiple tabs)
const onlineUsers = new Map<string, Set<string>>()

export function setupSocketHandlers(io: SocketServer) {

  io.on('connection', (socket: Socket) => {
    const userId = socket.handshake.auth?.userId as string
    const userName = socket.handshake.auth?.userName as string

    if (!userId) {
      socket.disconnect()
      return
    }

    // ── Presence: mark online & join personal notification room ─
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set())
    onlineUsers.get(userId)!.add(socket.id)
    socket.join(`user:${userId}`)

    supabaseAdmin.from('users').update({ is_online: true, last_seen: new Date().toISOString() }).eq('id', userId)
    socket.broadcast.emit('presence:update', { userId, isOnline: true })

    console.log(`✅ ${userName} (${userId}) connected — socket ${socket.id}`)

    // ── Join conversation rooms ──────────────────────────────
    socket.on('conversation:join', async (conversationId: string) => {
      socket.join(`conv:${conversationId}`)

      // Mark all unread messages as delivered for this user
      const { data: undelivered } = await supabaseAdmin
        .from('message_status')
        .select('message_id')
        .eq('user_id', userId)
        .eq('status', 'sent')

      if (undelivered && undelivered.length > 0) {
        const ids = undelivered.map((r: any) => r.message_id)
        await supabaseAdmin
          .from('message_status')
          .update({ status: 'delivered', delivered_at: new Date().toISOString() })
          .in('message_id', ids)
          .eq('user_id', userId)

        // Notify senders
        ids.forEach((msgId: string) => {
          socket.to(`conv:${conversationId}`).emit('message:status', {
            messageId: msgId,
            status: 'delivered',
            userId,
          })
        })
      }
    })

    socket.on('conversation:leave', (conversationId: string) => {
      socket.leave(`conv:${conversationId}`)
    })

    // ── Send message ─────────────────────────────────────────
    socket.on('message:send', async (payload: {
      clientId: string
      conversationId: string
      senderId: string
      senderName: string
      content: string
      messageType?: string
      replyToId?: string | null
    }, ack) => {
      try {
        // Idempotency check
        const { data: existing } = await supabaseAdmin
          .from('messages')
          .select('*')
          .eq('sender_id', payload.senderId)
          .eq('client_id', payload.clientId)
          .maybeSingle()

        if (existing) {
          ack?.({ success: true, message: existing })
          return
        }

        // Run insert, participants lookup, and reply lookup in parallel for low latency
        const insertPromise = supabaseAdmin
          .from('messages')
          .insert({
            client_id: payload.clientId,
            conversation_id: payload.conversationId,
            sender_id: payload.senderId,
            sender_name: payload.senderName,
            content: payload.content,
            message_type: payload.messageType || 'text',
            reply_to_id: payload.replyToId || null,
          })
          .select()
          .maybeSingle()

        const participantsPromise = supabaseAdmin
          .from('conversation_participants')
          .select('user_id')
          .eq('conversation_id', payload.conversationId)
          .neq('user_id', payload.senderId)

        const replyPromise = payload.replyToId
          ? supabaseAdmin
              .from('messages')
              .select('id, content, sender_name, message_type')
              .eq('id', payload.replyToId)
              .maybeSingle()
          : Promise.resolve({ data: null })

        const [insertRes, participantsRes, replyRes] = await Promise.all([
          insertPromise,
          participantsPromise,
          replyPromise,
        ])

        if (insertRes.error) throw insertRes.error
        const message = insertRes.data
        const participants = participantsRes.data || []
        const reply = replyRes.data || null

        const fullMessage = { ...message, reply_to: reply, reactions: [] }

        // Determine immediate delivery state upfront and emit right away
        const recipientRooms = participants.map((p: any) => `user:${p.user_id}`)
        const hasOnlineRecipient = participants.some((p: any) => onlineUsers.has(p.user_id))
        const initialStatus = hasOnlineRecipient ? 'delivered' : 'sent'

        io.to([`conv:${payload.conversationId}`, `user:${payload.senderId}`, ...recipientRooms]).emit(
          'message:new',
          fullMessage
        )

        ack?.({ success: true, message: fullMessage, status: initialStatus })

        // Persist message_status rows in a single batch write
        if (participants.length > 0) {
          const nowIso = new Date().toISOString()
          const statusRows = participants.map((p: any) => {
            const delivered = onlineUsers.has(p.user_id)
            return {
              message_id: message.id,
              user_id: p.user_id,
              status: delivered ? 'delivered' : 'sent',
              ...(delivered ? { delivered_at: nowIso } : {}),
            }
          })

          await supabaseAdmin
            .from('message_status')
            .upsert(statusRows, { onConflict: 'message_id,user_id' })

          for (const p of participants) {
            if (onlineUsers.has(p.user_id)) {
              io.to(`conv:${payload.conversationId}`).emit('message:status', {
                messageId: message.id,
                status: 'delivered',
                userId: p.user_id,
              })
            }
          }
        }
      } catch (err: any) {
        console.error('message:send error', err)
        ack?.({ success: false, error: err.message })
      }
    })

    // ── Read receipt ─────────────────────────────────────────
    socket.on('message:read', async ({ conversationId, messageIds }: {
      conversationId: string
      messageIds: string[]
    }) => {
      if (!messageIds?.length) return

      const rows = messageIds.map((id) => ({
        message_id: id,
        user_id: userId,
        status: 'read',
        read_at: new Date().toISOString(),
      }))

      await supabaseAdmin
        .from('message_status')
        .upsert(rows, { onConflict: 'message_id,user_id' })

      // Reset unread count
      await supabaseAdmin
        .from('conversation_participants')
        .update({ unread_count: 0 })
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)

      io.to(`conv:${conversationId}`).emit('message:status', {
        messageIds,
        status: 'read',
        userId,
      })
    })

    // ── Typing indicator ─────────────────────────────────────
    socket.on('typing:start', ({ conversationId }: { conversationId: string }) => {
      socket.to(`conv:${conversationId}`).emit('typing:update', {
        conversationId,
        userId,
        userName,
        isTyping: true,
      })
    })

    socket.on('typing:stop', ({ conversationId }: { conversationId: string }) => {
      socket.to(`conv:${conversationId}`).emit('typing:update', {
        conversationId,
        userId,
        userName,
        isTyping: false,
      })
    })

    // ── React to message ─────────────────────────────────────
    socket.on('message:react', async ({ messageId, conversationId, emoji }: {
      messageId: string
      conversationId: string
      emoji: string
    }) => {
      try {
        if (emoji) {
          await supabaseAdmin.from('message_reactions').upsert({
            message_id: messageId,
            user_id: userId,
            emoji,
          }, { onConflict: 'message_id,user_id' })
        } else {
          // Empty emoji = remove reaction
          await supabaseAdmin.from('message_reactions')
            .delete()
            .eq('message_id', messageId)
            .eq('user_id', userId)
        }

        // Broadcast updated reactions
        const { data: reactions } = await supabaseAdmin
          .from('message_reactions')
          .select('emoji, user_id, users(name)')
          .eq('message_id', messageId)

        io.to(`conv:${conversationId}`).emit('message:reactions', {
          messageId,
          reactions: (reactions || []).map((r: any) => ({
            emoji: r.emoji,
            user_id: r.user_id,
            sender_name: r.users?.name,
          })),
        })
      } catch (err: any) {
        console.error('message:react error', err)
      }
    })

    // ── Edit message ─────────────────────────────────────────
    socket.on('message:edit', async ({ messageId, conversationId, content }: {
      messageId: string
      conversationId: string
      content: string
    }, ack) => {
      try {
        // Fetch original to check ownership and 15-min window
        const { data: original } = await supabaseAdmin
          .from('messages')
          .select('sender_id, content, created_at')
          .eq('id', messageId)
          .maybeSingle()

        if (!original || original.sender_id !== userId) {
          return ack?.({ success: false, error: 'Unauthorised' })
        }

        const ageMs = Date.now() - new Date(original.created_at).getTime()
        if (ageMs > 15 * 60 * 1000) {
          return ack?.({ success: false, error: 'Messages can only be edited within 15 minutes' })
        }

        // Save old content to edit history
        await supabaseAdmin.from('message_edits').insert({
          message_id: messageId,
          old_content: original.content,
        })

        const { data: updated } = await supabaseAdmin
          .from('messages')
          .update({ content, is_edited: true, edited_at: new Date().toISOString() })
          .eq('id', messageId)
          .select()
          .maybeSingle()

        io.to(`conv:${conversationId}`).emit('message:edited', updated)
        ack?.({ success: true, message: updated })
      } catch (err: any) {
        ack?.({ success: false, error: err.message })
      }
    })

    // ── Delete message ───────────────────────────────────────
    socket.on('message:delete', async ({ messageId, conversationId, forEveryone }: {
      messageId: string
      conversationId: string
      forEveryone: boolean
    }, ack) => {
      try {
        const { data: original } = await supabaseAdmin
          .from('messages')
          .select('sender_id')
          .eq('id', messageId)
          .maybeSingle()

        if (forEveryone && original?.sender_id !== userId) {
          return ack?.({ success: false, error: 'Only the sender can delete for everyone' })
        }

        // SECURITY & AUDIT: Soft-delete only.
        // DO NOT delete the row or wipe the content column in the database!
        // is_deleted is flagged for clients, while original content remains preserved in Supabase.
        await supabaseAdmin.from('messages').update({
          is_deleted: true,
          deleted_for_everyone: forEveryone,
        }).eq('id', messageId)

        if (forEveryone) {
          io.to(`conv:${conversationId}`).emit('message:deleted', { messageId, forEveryone: true })
        } else {
          socket.emit('message:deleted', { messageId, forEveryone: false })
        }

        ack?.({ success: true })
      } catch (err: any) {
        ack?.({ success: false, error: err.message })
      }
    })

    // ── Star / Unstar message ─────────────────────────────────
    socket.on('message:star', async ({ messageId, isStarred }: { messageId: string; isStarred: boolean }, ack) => {
      try {
        if (isStarred) {
          await supabaseAdmin.from('starred_messages').upsert({
            user_id: userId,
            message_id: messageId,
          })
        } else {
          await supabaseAdmin.from('starred_messages')
            .delete()
            .eq('user_id', userId)
            .eq('message_id', messageId)
        }
        ack?.({ success: true, isStarred })
      } catch (err: any) {
        ack?.({ success: false, error: err.message })
      }
    })

    // ── Pin / Unpin message ───────────────────────────────────
    socket.on('message:pin', async ({ messageId, conversationId, isPinned }: {
      messageId: string
      conversationId: string
      isPinned: boolean
    }, ack) => {
      try {
        if (isPinned) {
          await supabaseAdmin.from('pinned_messages').upsert({
            conversation_id: conversationId,
            message_id: messageId,
            pinned_by: userId,
          })
        } else {
          await supabaseAdmin.from('pinned_messages')
            .delete()
            .eq('conversation_id', conversationId)
            .eq('message_id', messageId)
        }
        io.to(`conv:${conversationId}`).emit('message:pinned', { messageId, isPinned })
        ack?.({ success: true })
      } catch (err: any) {
        ack?.({ success: false, error: err.message })
      }
    })

    // ── Calling signaling (1:1 & group calls) ────────────────
    socket.on('call:invite', (payload: {
      conversationId: string
      roomId: string
      callType: 'voice' | 'video'
      callerName: string
      callerImage?: string | null
      calleeIds: string[]
      conversationName?: string
    }) => {
      if (!payload?.calleeIds?.length) return
      for (const calleeId of payload.calleeIds) {
        if (calleeId === userId) continue
        io.to(`user:${calleeId}`).emit('call:incoming', {
          conversationId: payload.conversationId,
          roomId: payload.roomId,
          callType: payload.callType,
          callerId: userId,
          callerName: payload.callerName || userName,
          callerImage: payload.callerImage || null,
          conversationName: payload.conversationName || payload.callerName || userName,
        })
      }
    })

    socket.on('call:accept', ({ callerId, roomId, callType }: {
      callerId: string
      roomId: string
      callType: 'voice' | 'video'
    }) => {
      if (!callerId) return
      io.to(`user:${callerId}`).emit('call:accepted', {
        calleeId: userId,
        calleeName: userName,
        roomId,
        callType,
      })
    })

    socket.on('call:reject', ({ callerId, roomId }: { callerId: string; roomId: string }) => {
      if (!callerId) return
      io.to(`user:${callerId}`).emit('call:rejected', {
        calleeId: userId,
        calleeName: userName,
        roomId,
      })
    })

    socket.on('call:cancel', ({ calleeIds, roomId }: { calleeIds: string[]; roomId: string }) => {
      if (!calleeIds?.length) return
      for (const calleeId of calleeIds) {
        io.to(`user:${calleeId}`).emit('call:canceled', {
          callerId: userId,
          roomId,
        })
      }
    })

    socket.on('call:end', ({ conversationId, roomId }: { conversationId: string; roomId: string }) => {
      if (!conversationId) return
      socket.to(`conv:${conversationId}`).emit('call:ended', { userId, roomId })
    })

    // ── Disconnect ───────────────────────────────────────────
    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId)
      if (sockets) {
        sockets.delete(socket.id)
        if (sockets.size === 0) {
          onlineUsers.delete(userId)
          const lastSeen = new Date().toISOString()
          await supabaseAdmin.from('users').update({ is_online: false, last_seen: lastSeen }).eq('id', userId)
          socket.broadcast.emit('presence:update', { userId, isOnline: false, lastSeen })
          console.log(`❌ ${userName} (${userId}) disconnected`)
        }
      }
    })
  })
}

export { onlineUsers }
