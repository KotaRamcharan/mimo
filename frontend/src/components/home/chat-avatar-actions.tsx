import { IMessage, useConversationStore } from '@/store/chat-store'
import { Ban, LogOut } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import React from 'react'

type ChatAvatarActionsProps = {
  message: IMessage
  me: any
}

const ChatAvatarActions = ({ me, message }: ChatAvatarActionsProps) => {
  const { selectedConversation, setSelectedConversation } = useConversationStore()

  const isMember = selectedConversation?.participants.includes(message.sender?.id || '')
  const fromAI = message.sender_name === 'ChatGPT'
  const isGroup = selectedConversation?.is_group

  const handleKickUser = async (e: React.MouseEvent) => {
    if (fromAI) return
    e.stopPropagation()
    if (!selectedConversation || !message.sender?.id) return
    try {
      await supabase
        .from('conversation_participants')
        .delete()
        .eq('conversation_id', selectedConversation.id)
        .eq('user_id', message.sender.id)

      setSelectedConversation({
        ...selectedConversation,
        participants: selectedConversation.participants.filter((id) => id !== message.sender?.id),
      })
    } catch (error) {
      toast.error('Failed to kick user')
    }
  }

  const handleCreateConversation = async () => {
    if (fromAI || !message.sender?.id || !me?.id) return

    try {
      // Check if DM conversation already exists
      const { data: existing } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', me.id)

      const myConvIds = existing?.map((r: any) => r.conversation_id) || []

      const { data: otherParticipants } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', message.sender.id)
        .in('conversation_id', myConvIds)

      if (otherParticipants && otherParticipants.length > 0) {
        // Find DM conversation
        for (const p of otherParticipants) {
          const { data: conv } = await supabase
            .from('conversations')
            .select('*')
            .eq('id', p.conversation_id)
            .eq('is_group', false)
            .single()
          if (conv) {
            setSelectedConversation({
              id: conv.id,
              participants: [me.id, message.sender.id],
              is_group: false,
              name: message.sender.name || undefined,
              image: message.sender.image || undefined,
              is_online: message.sender.is_online,
            })
            return
          }
        }
      }

      // Create new DM conversation
      const { data: conv, error } = await supabase
        .from('conversations')
        .insert({ is_group: false })
        .select()
        .single()
      if (error) throw error

      await supabase.from('conversation_participants').insert([
        { conversation_id: conv.id, user_id: me.id },
        { conversation_id: conv.id, user_id: message.sender.id },
      ])

      setSelectedConversation({
        id: conv.id,
        participants: [me.id, message.sender.id],
        is_group: false,
        name: message.sender.name || undefined,
        image: message.sender.image || undefined,
        is_online: message.sender.is_online,
      })
    } catch (error) {
      toast.error('Failed to create conversation')
    }
  }

  return (
    <div
      className="text-[11px] flex gap-4 justify-between font-bold cursor-pointer group"
      onClick={handleCreateConversation}
    >
      {isGroup && message.sender_name}

      {!isMember && !fromAI && isGroup && <Ban size={16} className="text-red-500" />}
      {isGroup && isMember && selectedConversation?.admin_id === me?.id && (
        <LogOut size={16} className="text-red-500 opacity-0 group-hover:opacity-100" onClick={handleKickUser} />
      )}
    </div>
  )
}
export default ChatAvatarActions
