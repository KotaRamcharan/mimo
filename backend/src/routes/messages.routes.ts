import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const messagesRouter = Router()

/**
 * Get messages for a conversation
 * GET /api/messages/:conversationId
 */
messagesRouter.get('/:conversationId', async (req: Request, res: Response) => {
  const { conversationId } = req.params

  try {
    const { data, error } = await supabaseAdmin
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    if (error) throw error

    return res.json({ messages: data || [] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Send a message
 * POST /api/messages
 */
messagesRouter.post('/', async (req: Request, res: Response) => {
  const { conversation_id, sender_id, sender_name, content, message_type } = req.body

  if (!conversation_id || !content || !sender_id) {
    return res.status(400).json({ error: 'conversation_id, sender_id, and content are required' })
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('messages')
      .insert({
        conversation_id,
        sender_id,
        sender_name: sender_name || 'User',
        content,
        message_type: message_type || 'text',
      })
      .select()
      .single()

    if (error) throw error

    // Broadcast over Supabase Realtime so connected clients get it instantly
    await supabaseAdmin.channel(`messages-${conversation_id}`).send({
      type: 'broadcast',
      event: 'new_message',
      payload: data,
    })

    return res.status(201).json({ message: data })
  } catch (err: any) {
    console.error('Error sending message:', err)
    return res.status(500).json({ error: err.message })
  }
})
