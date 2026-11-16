import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const conversationsRouter = Router()

/**
 * Create a new conversation and its participants
 */
conversationsRouter.post('/', async (req: Request, res: Response) => {
  const { isGroup, groupName, groupImage, adminId, participants } = req.body

  if (!participants || !Array.isArray(participants) || participants.length === 0) {
    return res.status(400).json({ error: 'Participants array is required' })
  }

  try {
    // 1. Insert conversation
    const { data: conv, error: convError } = await supabaseAdmin
      .from('conversations')
      .insert({
        is_group: !!isGroup,
        group_name: isGroup ? groupName : null,
        group_image: isGroup ? groupImage : null,
        admin_id: isGroup ? adminId : null,
      })
      .select()
      .single()

    if (convError) throw convError

    // 2. Insert participants
    const participantRows = participants.map((uid: string) => ({
      conversation_id: conv.id,
      user_id: uid,
    }))

    const { error: partError } = await supabaseAdmin
      .from('conversation_participants')
      .insert(participantRows)

    if (partError) throw partError

    return res.status(201).json({ conversation: conv })
  } catch (err: any) {
    console.error('Error creating conversation:', err)
    return res.status(500).json({ error: err.message || 'Failed to create conversation' })
  }
})

/**
 * Get conversations for a specific user
 */
conversationsRouter.get('/user/:userId', async (req: Request, res: Response) => {
  const { userId } = req.params

  try {
    const { data: participantRows, error: pErr } = await supabaseAdmin
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', userId)

    if (pErr) throw pErr

    if (!participantRows || participantRows.length === 0) {
      return res.json({ conversations: [] })
    }

    const convIds = participantRows.map((r) => r.conversation_id)

    const { data: convData, error: cErr } = await supabaseAdmin
      .from('conversations')
      .select(`
        id, is_group, group_name, group_image, admin_id, created_at,
        conversation_participants(user_id),
        messages(id, content, sender_id, sender_name, message_type, created_at)
      `)
      .in('id', convIds)

    if (cErr) throw cErr

    return res.json({ conversations: convData || [] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

