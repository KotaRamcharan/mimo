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

    // 2. Fetch conversations, participants with user profiles, and latest messages in parallel
    const [convRes, participantsRes, latestMsgsRes] = await Promise.all([
      supabaseAdmin
        .from('conversations')
        .select('id, is_group, group_name, group_image, admin_id, created_at')
        .in('id', convIds),
      supabaseAdmin
        .from('conversation_participants')
        .select('conversation_id, user_id, users(id, name, email, image, is_online)')
        .in('conversation_id', convIds),
      supabaseAdmin
        .from('messages')
        .select('id, conversation_id, content, sender_id, sender_name, message_type, created_at')
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false })
        .limit(100),
    ])

    if (convRes.error) throw convRes.error
    if (participantsRes.error) throw participantsRes.error

    // Group participants by conversation
    const participantsByConv = new Map<string, any[]>()
    for (const p of (participantsRes.data || [])) {
      const list = participantsByConv.get(p.conversation_id) || []
      list.push(p)
      participantsByConv.set(p.conversation_id, list)
    }

    // Map latest message per conversation
    const latestMsgByConv = new Map<string, any>()
    for (const m of (latestMsgsRes.data || [])) {
      if (!latestMsgByConv.has(m.conversation_id)) {
        latestMsgByConv.set(m.conversation_id, m)
      }
    }

    const result = (convRes.data || []).map((conv: any) => {
      const parts = participantsByConv.get(conv.id) || []
      const participantIds = parts.map((p: any) => p.user_id)
      const otherPart = conv.is_group ? null : parts.find((p: any) => p.user_id !== userId)
      const otherUser = otherPart?.users

      return {
        id: conv.id,
        is_group: conv.is_group,
        group_name: conv.group_name,
        group_image: conv.group_image,
        name: conv.is_group ? conv.group_name : (otherUser?.name || otherUser?.email?.split('@')[0] || 'User'),
        image: conv.is_group ? conv.group_image : (otherUser?.image || null),
        is_online: otherUser?.is_online || false,
        participants: participantIds,
        last_message: latestMsgByConv.get(conv.id) || null,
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
        const { data: existingConv } = await supabaseAdmin.from('conversations').select('*').eq('id', commonId).maybeSingle()
        if (existingConv && !existingConv.is_group) {
          targetConv = existingConv
        }
      }
    }

    if (!targetConv) {
      // Ensure all participants exist in public.users to prevent FK constraint errors
      for (const uid of allParticipants) {
        const { data: userExists } = await supabaseAdmin.from('users').select('id').eq('id', uid).maybeSingle()
        if (!userExists) {
          const { data: authData } = await supabaseAdmin.auth.admin.getUserById(uid)
          if (authData?.user) {
            const userEmail = authData.user.email || ''
            await supabaseAdmin.from('users').upsert({
              id: uid,
              email: userEmail,
              name: authData.user.user_metadata?.full_name || userEmail.split('@')[0] || 'User',
              about: 'Hey there! I am using Mino.',
              image: `https://api.dicebear.com/7.x/avataaars/svg?seed=${userEmail}`,
              is_online: true,
            })
          }
        }
      }

      // Create new conversation
      const { data: newConv, error: cErr } = await supabaseAdmin
        .from('conversations')
        .insert({
          is_group: !!isGroup,
          group_name: isGroup ? groupName : null,
          group_image: isGroup ? groupImage : null,
        })
        .select()
        .maybeSingle()

      if (cErr) throw cErr
      if (!newConv) throw new Error('Failed to create conversation record')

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
    const { data: otherUser } = await supabaseAdmin.from('users').select('*').eq('id', otherUserId).maybeSingle()

    // Fetch latest message if any exists
    let latestMsg = null
    const { data: msgData } = await supabaseAdmin
      .from('messages')
      .select('*')
      .eq('conversation_id', targetConv.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (msgData) latestMsg = msgData

    const formattedConv = {
      id: targetConv.id,
      is_group: targetConv.is_group,
      group_name: targetConv.group_name,
      group_image: targetConv.group_image,
      name: targetConv.is_group ? targetConv.group_name : (otherUser?.name || otherUser?.email?.split('@')[0] || 'User'),
      image: targetConv.is_group ? targetConv.group_image : (otherUser?.image || null),
      is_online: otherUser?.is_online || false,
      participants: allParticipants,
      last_message: latestMsg,
    }

    return res.status(200).json({ conversation: formattedConv })
  } catch (err: any) {
    console.error('Error creating conversation:', err)
    return res.status(500).json({ error: err.message })
  }
})
