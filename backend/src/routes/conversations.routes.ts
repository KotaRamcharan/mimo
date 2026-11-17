import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const conversationsRouter = Router()

/**
 * Get all conversations for a user
 * GET /api/conversations?userId=...
 */
conversationsRouter.get('/', async (req: Request, res: Response) => {
  const userId = req.query.userId as string

  if (!userId) {
    return res.status(400).json({ error: 'userId query parameter is required' })
  }

  try {
    // 1. Get conversation IDs for user
    const { data: participantRows, error: pErr } = await supabaseAdmin
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', userId)

    if (pErr) throw pErr
    if (!participantRows || participantRows.length === 0) {
      return res.json({ conversations: [] })
    }

    const convIds = participantRows.map((r) => r.conversation_id)

    // 2. Fetch conversations with participants and messages
    const { data: convData, error: cErr } = await supabaseAdmin
      .from('conversations')
      .select(`
        id, is_group, group_name, group_image, admin_id, created_at,
        conversation_participants(user_id),
        messages(id, content, sender_id, sender_name, message_type, created_at)
      `)
      .in('id', convIds)

    if (cErr) throw cErr

    // 3. Collect other user details for DMs
    const allUsersResult = await supabaseAdmin.from('users').select('*')
    const userMap = new Map((allUsersResult.data || []).map((u) => [u.id, u]))

    const result = (convData || []).map((conv: any) => {
      const participants = (conv.conversation_participants || []).map((p: any) => p.user_id)
      const otherUserId = conv.is_group ? null : participants.find((id: string) => id !== userId)
      const otherUser = otherUserId ? userMap.get(otherUserId) : null

      const msgs = conv.messages || []
      const lastMessage = msgs.length > 0
        ? msgs.reduce((a: any, b: any) => (new Date(a.created_at) > new Date(b.created_at) ? a : b))
        : null

      return {
        id: conv.id,
        is_group: conv.is_group,
        group_name: conv.group_name,
        group_image: conv.group_image,
        name: conv.is_group ? conv.group_name : (otherUser?.name || otherUser?.email?.split('@')[0] || 'User'),
        image: conv.is_group ? conv.group_image : (otherUser?.image || null),
        is_online: otherUser?.is_online || false,
        participants,
        last_message: lastMessage,
      }
    })

    return res.json({ conversations: result })
  } catch (err: any) {
    console.error('Error fetching conversations:', err)
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Create or get conversation
 * POST /api/conversations
 */
conversationsRouter.post('/', async (req: Request, res: Response) => {
  const { user1Id, user2Id, participants, isGroup, groupName, groupImage } = req.body

  const allParticipants = participants || [user1Id, user2Id].filter(Boolean)

  if (allParticipants.length < 2) {
    return res.status(400).json({ error: 'At least 2 participants required' })
  }

  try {
    let targetConv = null

    // If direct chat, check if conversation already exists
    if (!isGroup && allParticipants.length === 2) {
      const [u1, u2] = allParticipants
      const { data: p1 } = await supabaseAdmin.from('conversation_participants').select('conversation_id').eq('user_id', u1)
      const { data: p2 } = await supabaseAdmin.from('conversation_participants').select('conversation_id').eq('user_id', u2)

      const ids1 = new Set((p1 || []).map((r) => r.conversation_id))
      const commonId = (p2 || []).find((r) => ids1.has(r.conversation_id))?.conversation_id

      if (commonId) {
        const { data: existingConv } = await supabaseAdmin.from('conversations').select('*').eq('id', commonId).single()
        if (existingConv && !existingConv.is_group) {
          targetConv = existingConv
        }
      }
    }

    if (!targetConv) {
      // Create new conversation
      const { data: newConv, error: cErr } = await supabaseAdmin
        .from('conversations')
        .insert({
          is_group: !!isGroup,
          group_name: isGroup ? groupName : null,
          group_image: isGroup ? groupImage : null,
        })
        .select()
        .single()

      if (cErr) throw cErr

      // Add participants
      const rows = allParticipants.map((uid: string) => ({
        conversation_id: newConv.id,
        user_id: uid,
      }))

      const { error: pErr } = await supabaseAdmin.from('conversation_participants').insert(rows)
      if (pErr) throw pErr

      targetConv = newConv
    }

    // Format conversation with other user info so client receives complete object
    const otherUserId = allParticipants.find((id: string) => id !== user1Id) || allParticipants[1]
    const { data: otherUser } = await supabaseAdmin.from('users').select('*').eq('id', otherUserId).single()

    const formattedConv = {
      id: targetConv.id,
      is_group: targetConv.is_group,
      group_name: targetConv.group_name,
      group_image: targetConv.group_image,
      name: targetConv.is_group ? targetConv.group_name : (otherUser?.name || otherUser?.email?.split('@')[0] || 'User'),
      image: targetConv.is_group ? targetConv.group_image : (otherUser?.image || null),
      is_online: otherUser?.is_online || false,
      participants: allParticipants,
      last_message: null,
    }

    return res.status(200).json({ conversation: formattedConv })
  } catch (err: any) {
    console.error('Error creating conversation:', err)
    return res.status(500).json({ error: err.message })
  }
})
