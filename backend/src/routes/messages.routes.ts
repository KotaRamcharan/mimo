import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const messagesRouter = Router()

/**
 * Get messages for a conversation
 * GET /api/messages/:conversationId
 */
messagesRouter.get('/:conversationId', async (req: Request, res: Response) => {
  const { conversationId } = req.params
  const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 150, 20), 500)

  try {
    const { data, error } = await supabaseAdmin
      .from('messages')
      .select('*, reply_to:reply_to_id(id, content, sender_name, message_type), message_status(user_id, status)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(limit)

    let rawMessages = data

    if (error) {
      // Fallback query if relation join is not available
      const { data: fallbackData, error: fErr } = await supabaseAdmin
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(limit)

      if (fErr) throw fErr
      rawMessages = fallbackData
    }

    // Determine read/delivery status for each message
    const formatted = (rawMessages || []).map((msg: any) => {
      let status: 'pending' | 'sent' | 'delivered' | 'read' = 'sent'
      if (msg.message_status && msg.message_status.length > 0) {
        if (msg.message_status.some((s: any) => s.status === 'read')) {
          status = 'read'
        } else if (msg.message_status.some((s: any) => s.status === 'delivered')) {
          status = 'delivered'
        }
      }
      return {
        ...msg,
        status,
      }
    })

    return res.json({ messages: formatted })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Send a message
 * POST /api/messages
 */
messagesRouter.post('/', async (req: Request, res: Response) => {
  const { conversation_id, sender_id, sender_name, content, message_type, reply_to_id } = req.body

  if (!conversation_id || !content || !sender_id) {
    return res.status(400).json({ error: 'conversation_id, sender_id, and content are required' })
  }

  try {
    // SECURITY: Ensure sender is a participant of this conversation
    const { data: participant } = await supabaseAdmin
      .from('conversation_participants')
      .select('user_id')
      .eq('conversation_id', conversation_id)
      .eq('user_id', sender_id)
      .maybeSingle()

    if (!participant) {
      return res.status(403).json({ error: 'You are not a participant in this conversation' })
    }

    const { data, error } = await supabaseAdmin
      .from('messages')
      .insert({
        conversation_id,
        sender_id,
        sender_name: sender_name || 'User',
        content,
        message_type: message_type || 'text',
        reply_to_id: reply_to_id || null,
      })
      .select('*, reply_to:reply_to_id(id, content, sender_name, message_type)')
      .maybeSingle()

    if (error) throw error

    // Create message_status rows for all other participants
    const { data: participants } = await supabaseAdmin
      .from('conversation_participants')
      .select('user_id')
      .eq('conversation_id', conversation_id)
      .neq('user_id', sender_id)

    if (participants && participants.length > 0) {
      const statusRows = participants.map((p) => ({
        message_id: data.id,
        user_id: p.user_id,
        status: 'sent',
      }))
      await supabaseAdmin.from('message_status').insert(statusRows)
    }

    // Broadcast over Supabase Realtime so connected clients get it instantly
    await supabaseAdmin.channel(`messages-${conversation_id}`).send({
      type: 'broadcast',
      event: 'new_message',
      payload: { ...data, status: 'sent' },
    })

    return res.status(201).json({ message: data })
  } catch (err: any) {
    console.error('Error sending message:', err)
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Soft delete a message (Never deletes row or wipes content in DB)
 * DELETE /api/messages/:messageId
 */
messagesRouter.delete('/:messageId', async (req: Request, res: Response) => {
  const { messageId } = req.params
  const { userId, forEveryone } = req.body

  try {
    const { data: original } = await supabaseAdmin
      .from('messages')
      .select('sender_id')
      .eq('id', messageId)
      .maybeSingle()

    if (!original) {
      return res.status(404).json({ error: 'Message not found' })
    }

    if (forEveryone && original.sender_id !== userId) {
      return res.status(403).json({ error: 'Only the sender can delete for everyone' })
    }

    // Soft delete: flag is_deleted = true, preserve content in DB for auditing
    const { data: updated, error } = await supabaseAdmin
      .from('messages')
      .update({
        is_deleted: true,
        deleted_for_everyone: !!forEveryone,
      })
      .eq('id', messageId)
      .select()
      .maybeSingle()

    if (error) throw error

    return res.json({ success: true, message: updated })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})
