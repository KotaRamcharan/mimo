import { ListFilter, Search, LogOut } from 'lucide-react'
import { Input } from '../ui/input'
import ThemeSwitch from './theme-switch'
import Conversation from './conversation'
import UserListDialog from './user-list-dialog'
import { useEffect, useState } from 'react'
import { useConversationStore } from '@/store/chat-store'
import { useAuth } from '@/context/AuthContext'
import { useConversations } from '@/hooks/useConversations'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'

const LeftPanel = () => {
  const { user, signOut } = useAuth()
  const { conversations, isLoading } = useConversations()
  const { selectedConversation, setSelectedConversation } = useConversationStore()
  const [search, setSearch] = useState('')

  useEffect(() => {
    const ids = conversations.map((c) => c.id)
    if (selectedConversation && !ids.includes(selectedConversation.id)) {
      setSelectedConversation(null)
    }
  }, [conversations, selectedConversation, setSelectedConversation])

  if (isLoading) return null

  const filtered = conversations.filter((c) => {
    const name = c.group_name || c.name || ''
    return name.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <div className="w-1/4 border-gray-600 border-r">
      <div className="sticky top-0 bg-left-panel z-10">
        {/* Header */}
        <div className="flex justify-between bg-gray-primary p-3 items-center">
          <Avatar className="h-9 w-9 cursor-pointer">
            <AvatarImage src={user?.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.email}`} />
            <AvatarFallback>{user?.email?.[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex items-center gap-3">
            <UserListDialog />
            <ThemeSwitch />
            <LogOut size={20} className="cursor-pointer text-gray-600 dark:text-gray-400" onClick={signOut} />
          </div>
        </div>
        <div className="p-3 flex items-center">
          <div className="relative h-10 mx-3 flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 z-10" size={18} />
            <Input
              type="text"
              placeholder="Search or start a new chat"
              className="pl-10 py-2 text-sm w-full rounded-lg border border-border/60 shadow-sm bg-gray-primary focus-visible:ring-transparent focus:border-green-primary"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <ListFilter className="cursor-pointer" />
        </div>
      </div>

      {/* Chat List */}
      <div className="my-3 flex flex-col gap-0 max-h-[80%] overflow-auto">
        {filtered.map((conversation) => (
          <Conversation key={conversation.id} conversation={conversation} />
        ))}
        {conversations.length === 0 && (
          <>
            <p className="text-center text-gray-500 text-sm mt-3">No conversations yet</p>
            <p className="text-center text-gray-500 text-sm mt-3">
              We understand {"you're"} an introvert, but {"you've"} got to start somewhere 😊
            </p>
          </>
        )}
      </div>
    </div>
  )
}
export default LeftPanel
