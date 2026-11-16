import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { Crown } from 'lucide-react'
import { Conversation } from '@/store/chat-store'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type GroupMembersDialogProps = {
  selectedConversation: Conversation
}

const GroupMembersDialog = ({ selectedConversation }: GroupMembersDialogProps) => {
  const [members, setMembers] = useState<any[]>([])

  useEffect(() => {
    if (!selectedConversation.participants.length) return
    supabase
      .from('users')
      .select('*')
      .in('id', selectedConversation.participants)
      .then(({ data }) => setMembers(data || []))
  }, [selectedConversation.participants])

  return (
    <Dialog>
      <DialogTrigger>
        <p className="text-xs text-muted-foreground text-left">See members</p>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="my-2">Current Members</DialogTitle>
          <DialogDescription>
            <div className="flex flex-col gap-3">
              {members?.map((user) => (
                <div key={user.id} className="flex gap-3 items-center p-2 rounded">
                  <Avatar className="overflow-visible relative">
                    {user.is_online && (
                      <div className="absolute top-0 right-0 w-2 h-2 bg-green-500 rounded-full border-2 border-foreground" />
                    )}
                    <AvatarImage src={user.image || ''} className="rounded-full object-cover" />
                    <AvatarFallback>
                      <div className="animate-pulse bg-gray-tertiary w-full h-full rounded-full"></div>
                    </AvatarFallback>
                  </Avatar>
                  <div className="w-full">
                    <div className="flex items-center justify-between">
                      <p className="text-md font-medium">{user.name || user.email.split('@')[0]}</p>
                      {selectedConversation.admin_id === user.id && (
                        <Crown size={16} className="text-yellow-400" />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}
export default GroupMembersDialog
