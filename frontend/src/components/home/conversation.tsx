import { formatDate } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { MessageSeenSvg } from '@/lib/svgs'
import { ImageIcon, Users, VideoIcon } from 'lucide-react'
import { useConversationStore, Conversation as ConvType } from '@/store/chat-store'
import { useAuth } from '@/context/AuthContext'

const Conversation = ({ conversation }: { conversation: ConvType }) => {
  const conversationImage = conversation.group_image || conversation.image
  const conversationName = conversation.group_name || conversation.name
  const lastMessage = conversation.last_message
  const lastMessageType = lastMessage?.message_type
  const { user } = useAuth()

  const { setSelectedConversation, selectedConversation } = useConversationStore()
  const activeBgClass = selectedConversation?.id === conversation.id

  return (
    <>
      <div
        className={`flex gap-2 items-center p-3 hover:bg-chat-hover cursor-pointer
          ${activeBgClass ? 'bg-gray-tertiary' : ''}
        `}
        onClick={() => setSelectedConversation(conversation)}
      >
        <Avatar className="border border-gray-900 overflow-visible relative">
          {conversation.is_online && (
            <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-foreground" />
          )}
          <AvatarImage src={conversationImage || '/placeholder.png'} className="object-cover rounded-full" />
          <AvatarFallback>
            <div className="animate-pulse bg-gray-tertiary w-full h-full rounded-full"></div>
          </AvatarFallback>
        </Avatar>
        <div className="w-full">
          <div className="flex items-center">
            <h3 className="text-sm font-medium">{conversationName}</h3>
            <span className="text-xs text-gray-500 ml-auto">
              {formatDate(lastMessage ? new Date(lastMessage.created_at).getTime() : Date.now())}
            </span>
          </div>
          <p className="text-[12px] mt-1 text-gray-500 flex items-center gap-1">
            {lastMessage?.sender_id === user?.id ? <MessageSeenSvg /> : ''}
            {conversation.is_group && <Users size={16} />}
            {!lastMessage && 'Say Hi!'}
            {lastMessageType === 'text' ? (
              lastMessage?.content && lastMessage.content.length > 30 ? (
                <span>{lastMessage.content.slice(0, 30)}...</span>
              ) : (
                <span>{lastMessage?.content}</span>
              )
            ) : null}
            {lastMessageType === 'image' && <ImageIcon size={16} />}
            {lastMessageType === 'video' && <VideoIcon size={16} />}
          </p>
        </div>
      </div>
      <hr className="h-[1px] mx-10 bg-gray-primary" />
    </>
  )
}
export default Conversation
