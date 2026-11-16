import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Conversation } from '@/store/chat-store'

export function useConversations() {
  const { user } = useAuth()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchConversations = async () => {
    if (!user) return
    // Get conversation IDs for the current user
    const { data: participantRows } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', user.id)

    if (!participantRows || participantRows.length === 0) {
      setConversations([])
      setIsLoading(false)
      return
    }

    const convIds = participantRows.map((r) => r.conversation_id)

    // Fetch conversations with participants and last message
    const { data: convData } = await supabase
      .from('conversations')
      .select(`
        id, is_group, group_name, group_image, admin_id, created_at,
        conversation_participants(user_id),
        messages(id, content, sender_id, message_type, created_at, sender_name)
      `)
      .in('id', convIds)
      .order('created_at', { referencedTable: 'messages', ascending: false })

    if (!convData) { setIsLoading(false); return }

    // For each DM conversation, get the other user's info
    const result: Conversation[] = []
    for (const conv of convData) {
      const participantIds = (conv.conversation_participants as any[]).map((p: any) => p.user_id)
      const otherUserId = conv.is_group ? null : participantIds.find((id: string) => id !== user.id)

      let otherUser: any = null
      if (otherUserId) {
        const { data } = await supabase.from('users').select('*').eq('id', otherUserId).single()
        otherUser = data
      }

      const msgs = (conv.messages as any[]) || []
      const lastMsg = msgs.length > 0 ? msgs.reduce((a: any, b: any) =>
        new Date(a.created_at) > new Date(b.created_at) ? a : b
      ) : null

      result.push({
        id: conv.id,
        is_group: conv.is_group,
        group_name: conv.group_name,
        group_image: conv.group_image,
        admin_id: conv.admin_id,
        participants: participantIds,
        name: conv.is_group ? conv.group_name : otherUser?.name || otherUser?.email?.split('@')[0],
        image: conv.is_group ? conv.group_image : otherUser?.image,
        is_online: otherUser?.is_online,
        last_message: lastMsg ? {
          id: lastMsg.id,
          conversation_id: conv.id,
          content: lastMsg.content,
          sender_id: lastMsg.sender_id,
          message_type: lastMsg.message_type,
          created_at: lastMsg.created_at,
        } : undefined,
      })
    }

    setConversations(result)
    setIsLoading(false)
  }

  useEffect(() => {
    fetchConversations()

    // Subscribe to new messages to refresh conversation list
    const channel = supabase
      .channel('conversations-updates')
      .on('broadcast', { event: 'conversation_ping' }, () => {
        fetchConversations()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        fetchConversations()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_participants' }, () => {
        fetchConversations()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [user])

  return { conversations, isLoading, refetch: fetchConversations }
}

