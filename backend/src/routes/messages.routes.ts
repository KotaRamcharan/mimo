import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const messagesRouter = Router()

/**
 * Get messages for a conversation
 */
messagesRouter.get('/:conversationId', async (req: Request, res: Response) => {
  const { conversationId } = req.params

  try {
    const { data, error } = await supabaseAdmin
      .from('messages')
      .select(`*, sender:users(id, name, email, image, is_online)`)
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
 */
messagesRouter.post('/', async (req: Request, res: Response) => {
  const { conversation_id, sender_id, sender_name, content, message_type } = req.body

  if (!conversation_id || !content) {
    return res.status(400).json({ error: 'conversation_id and content are required' })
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
      .select(`*, sender:users(id, name, email, image, is_online)`)
      .single()

    if (error) throw error

    return res.status(201).json({ message: data })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

