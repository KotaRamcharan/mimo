import { useEffect, useRef, useState } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog, DialogClose, DialogContent, DialogDescription,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { ImageIcon, MessageSquareDiff } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import { useConversationStore } from '@/store/chat-store'
import { useAuth } from '@/context/AuthContext'
import { useUsers } from '@/hooks/useUsers'

const UserListDialog = () => {
  const [selectedUsers, setSelectedUsers] = useState<string[]>([])
  const [groupName, setGroupName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [renderedImage, setRenderedImage] = useState('')

  const imgRef = useRef<HTMLInputElement>(null)
  const dialogCloseRef = useRef<HTMLButtonElement>(null)

  const { user } = useAuth()
  const users = useUsers()
  const { setSelectedConversation } = useConversationStore()

  const handleCreateConversation = async () => {
    if (selectedUsers.length === 0 || !user) return
    setIsLoading(true)
    try {
      const isGroup = selectedUsers.length > 1

      if (!isGroup) {
        const targetUserId = selectedUsers[0]
        const { data: myConvs } = await supabase
          .from('conversation_participants')
          .select('conversation_id')
          .eq('user_id', user.id)

        if (myConvs && myConvs.length > 0) {
          const convIds = myConvs.map((c) => c.conversation_id)
          const { data: commonConvs } = await supabase
            .from('conversation_participants')
            .select('conversation_id, conversations(is_group)')
            .in('conversation_id', convIds)
            .eq('user_id', targetUserId)

          const existingDirect = commonConvs?.find((c) => !(c.conversations as any)?.is_group)
          if (existingDirect) {
            const otherUser = users.find((u) => u.id === targetUserId)
            setSelectedConversation({
              id: existingDirect.conversation_id,
              participants: [user.id, targetUserId],
              is_group: false,
              image: otherUser?.image || undefined,
              name: otherUser?.name || otherUser?.email?.split('@')[0],
              admin_id: user.id,
            })
            dialogCloseRef.current?.click()
            setSelectedUsers([])
            return
          }
        }
      }

      let groupImageUrl = ''
      if (isGroup && selectedImage) {
        const fileExt = selectedImage.name.split('.').pop()
        const fileName = `group-${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage.from('media').upload(fileName, selectedImage)
        if (!uploadError) {
          const { data } = supabase.storage.from('media').getPublicUrl(fileName)
          groupImageUrl = data.publicUrl
        }
      }

      // Create conversation via backend API (or direct fallback)
      const allParticipants = [...selectedUsers, user.id]
      let conv: any = null

      try {
        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            isGroup,
            groupName: isGroup ? groupName : null,
            groupImage: isGroup && groupImageUrl ? groupImageUrl : null,
            adminId: isGroup ? user.id : null,
            participants: allParticipants,
          }),
        })
        if (res.ok) {
          const resData = await res.json()
          conv = resData.conversation
        }
      } catch (e) {
        console.warn('Backend endpoint unavailable, falling back to direct supabase...')
      }

      if (!conv) {
        const { data: directConv, error: convError } = await supabase.from('conversations').insert({
          is_group: isGroup,
          group_name: isGroup ? groupName : null,
          group_image: isGroup && groupImageUrl ? groupImageUrl : null,
          admin_id: isGroup ? user.id : null,
        }).select().single()
        if (convError) throw convError
        conv = directConv

        const { error: partError } = await supabase.from('conversation_participants').insert(
          allParticipants.map((uid) => ({ conversation_id: conv.id, user_id: uid }))
        )
        if (partError) throw partError
      }

      dialogCloseRef.current?.click()
      setSelectedUsers([])
      setGroupName('')
      setSelectedImage(null)

      const otherUser = users.find((u) => u.id === selectedUsers[0])

      setSelectedConversation({
        id: conv.id,
        participants: allParticipants,
        is_group: isGroup,
        image: isGroup ? groupImageUrl : otherUser?.image || undefined,
        name: isGroup ? groupName : otherUser?.name || otherUser?.email?.split('@')[0],
        admin_id: user.id,
      })
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create conversation')
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (!selectedImage) return setRenderedImage('')
    const reader = new FileReader()
    reader.onload = (e) => setRenderedImage(e.target?.result as string)
    reader.readAsDataURL(selectedImage)
  }, [selectedImage])

  return (
    <Dialog>
      <DialogTrigger>
        <MessageSquareDiff size={20} />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogClose ref={dialogCloseRef} />
          <DialogTitle>USERS</DialogTitle>
        </DialogHeader>
        <DialogDescription>Start a new chat</DialogDescription>
        {renderedImage && (
          <div className="w-16 h-16 relative mx-auto">
            <img src={renderedImage} alt="user image" className="rounded-full object-cover w-full h-full" />
          </div>
        )}
        <input type="file" accept="image/*" ref={imgRef} hidden onChange={(e) => setSelectedImage(e.target.files![0])} />
        {selectedUsers.length > 1 && (
          <>
            <Input placeholder="Group Name" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            <Button className="flex gap-2" onClick={() => imgRef.current?.click()}>
              <ImageIcon size={20} /> Group Image
            </Button>
          </>
        )}
        <div className="flex flex-col gap-3 overflow-auto max-h-60">
          {users?.map((u) => (
            <div
              key={u.id}
              className={`flex gap-3 items-center p-2 rounded cursor-pointer active:scale-95 transition-all ease-in-out duration-300
                ${selectedUsers.includes(u.id) ? 'bg-green-primary' : ''}`}
              onClick={() => {
                if (selectedUsers.includes(u.id)) {
                  setSelectedUsers(selectedUsers.filter((id) => id !== u.id))
                } else {
                  setSelectedUsers([...selectedUsers, u.id])
                }
              }}
            >
              <Avatar className="overflow-visible relative">
                {u.is_online && (
                  <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-foreground" />
                )}
                <AvatarImage src={u.image || ''} className="rounded-full object-cover" />
                <AvatarFallback>
                  <div className="animate-pulse bg-gray-tertiary w-full h-full rounded-full"></div>
                </AvatarFallback>
              </Avatar>
              <div className="w-full">
                <div className="flex items-center justify-between">
                  <p className="text-md font-medium">{u.name || u.email.split('@')[0]}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-between">
          <Button variant="outline">Cancel</Button>
          <Button
            onClick={handleCreateConversation}
            disabled={selectedUsers.length === 0 || (selectedUsers.length > 1 && !groupName) || isLoading}
          >
            {isLoading ? <div className="w-5 h-5 border-t-2 border-b-2 rounded-full animate-spin" /> : 'Create'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
export default UserListDialog
