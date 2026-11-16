import ChatBubble from './chat-bubble'
import { useConversationStore } from '@/store/chat-store'
import { useEffect, useRef } from 'react'
import { useMessages } from '@/hooks/useMessages'
import { useCurrentUser } from '@/hooks/useUsers'

const MessageContainer = () => {
  const { selectedConversation } = useConversationStore()
  const { messages } = useMessages(selectedConversation?.id)
  const me = useCurrentUser()
  const lastMessageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setTimeout(() => {
      lastMessageRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
  }, [messages])

  return (
    <div className="relative p-3 flex-1 overflow-auto h-full bg-chat-tile-light dark:bg-chat-tile-dark">
      <div className="mx-12 flex flex-col gap-3">
        {messages?.map((msg, idx) => (
          <div key={msg.id} ref={lastMessageRef}>
            <ChatBubble message={msg} me={me} previousMessage={idx > 0 ? messages[idx - 1] : undefined} />
          </div>
        ))}
      </div>
    </div>
  )
}
export default MessageContainer
