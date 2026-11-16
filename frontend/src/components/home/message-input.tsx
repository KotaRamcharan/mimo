import { Laugh, Mic, Send } from 'lucide-react'
import { Input } from '../ui/input'
import { useState } from 'react'
import { Button } from '../ui/button'
import { supabase } from '@/lib/supabase'
import { useConversationStore } from '@/store/chat-store'
import { useAuth } from '@/context/AuthContext'
import toast from 'react-hot-toast'
import useComponentVisible from '@/hooks/useComponentVisible'
import EmojiPicker, { Theme } from 'emoji-picker-react'
import MediaDropdown from './media-dropdown'

const MessageInput = () => {
  const [msgText, setMsgText] = useState('')
  const { selectedConversation } = useConversationStore()
  const { user } = useAuth()
  const { ref, isComponentVisible, setIsComponentVisible } = useComponentVisible(false)

  const handleSendTextMsg = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!msgText.trim() || !selectedConversation || !user) return
    const textToSend = msgText.trim()
    setMsgText('')

    try {
      const senderName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
      const { data: newMsg, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: selectedConversation.id,
          sender_id: user.id,
          sender_name: senderName,
          content: textToSend,
          message_type: 'text',
        })
        .select(`*, sender:users(id, name, email, image, is_online)`)
        .single()

      if (error) throw error

      // Broadcast immediately to the conversation channel for ultra-fast delivery
      const msgChannel = supabase.channel(`messages-${selectedConversation.id}`, {
        config: { broadcast: { self: true } }
      })
      await msgChannel.send({
        type: 'broadcast',
        event: 'new_message',
        payload: newMsg,
      })

      // Notify conversation list to refresh last message
      const convChannel = supabase.channel('conversations-updates')
      await convChannel.send({
        type: 'broadcast',
        event: 'conversation_ping',
        payload: { conversation_id: selectedConversation.id },
      })
    } catch (err: any) {
      toast.error(err.message)
      setMsgText(textToSend)
    }
  }

  return (
    <div className="bg-gray-primary p-2 flex gap-4 items-center">
      <div className="relative flex gap-2 ml-2">
        <div ref={ref} onClick={() => setIsComponentVisible(true)}>
          {isComponentVisible && (
            <div className="emoji-picker-popover">
              <EmojiPicker
                theme={Theme.DARK}
                onEmojiClick={(emojiObject) => {
                  setMsgText((prev) => prev + emojiObject.emoji)
                }}
              />
            </div>
          )}
          <Laugh className="text-gray-600 dark:text-gray-400" />
        </div>
        <MediaDropdown />
      </div>
      <form onSubmit={handleSendTextMsg} className="w-full flex gap-3">
        <div className="flex-1">
          <Input
            type="text"
            placeholder="Type a message"
            className="py-2 text-sm w-full rounded-lg border border-border/50 shadow-sm bg-gray-tertiary focus-visible:ring-transparent focus:border-green-primary"
            value={msgText}
            onChange={(e) => setMsgText(e.target.value)}
          />
        </div>
        <div className="mr-4 flex items-center gap-3">
          {msgText.length > 0 ? (
            <Button type="submit" size="sm" className="bg-transparent text-foreground hover:bg-transparent">
              <Send />
            </Button>
          ) : (
            <Button type="submit" size="sm" className="bg-transparent text-foreground hover:bg-transparent">
              <Mic />
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
export default MessageInput
