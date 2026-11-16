import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { IMessage } from '@/store/chat-store'

export function useMessages(conversationId: string | undefined) {
  const [messages, setMessages] = useState<IMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchMessages = async () => {
    if (!conversationId) return
    const { data } = await supabase
      .from('messages')
      .select(`*, sender:users(id, name, email, image, is_online)`)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    setMessages((data as IMessage[]) || [])
    setIsLoading(false)
  }

  useEffect(() => {
    if (!conversationId) return
    setIsLoading(true)
    fetchMessages()

    const channel = supabase
      .channel(`messages-${conversationId}`, { config: { broadcast: { self: true } } })
      .on('broadcast', { event: 'new_message' }, ({ payload }) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === payload.id)) return prev
          return [...prev, payload as IMessage]
        })
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`
      }, (payload) => {
        supabase
          .from('messages')
          .select(`*, sender:users(id, name, email, image, is_online)`)
          .eq('id', payload.new.id)
          .single()
          .then(({ data }) => {
            if (data) {
              setMessages((prev) => {
                if (prev.some((m) => m.id === (data as IMessage).id)) return prev
                return [...prev, data as IMessage]
              })
            }
          })
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [conversationId])

  return { messages, isLoading }
}
