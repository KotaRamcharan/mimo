import { useEffect, useRef, useState } from 'react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { ImageIcon, Plus, Video } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription } from '../ui/dialog'
import { Button } from '../ui/button'
import ReactPlayer from 'react-player'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import { useConversationStore } from '@/store/chat-store'
import { useAuth } from '@/context/AuthContext'

const MediaDropdown = () => {
  const imageInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const { selectedConversation } = useConversationStore()
  const { user } = useAuth()

  const uploadFile = async (file: File, type: 'image' | 'video') => {
    const fileExt = file.name.split('.').pop()
    const fileName = `${type}-${Date.now()}.${fileExt}`
    const { error } = await supabase.storage.from('media').upload(fileName, file)
    if (error) throw error
    const { data } = supabase.storage.from('media').getPublicUrl(fileName)
    return data.publicUrl
  }

  const handleSendImage = async () => {
    if (!selectedImage || !selectedConversation || !user) return
    setIsLoading(true)
    try {
      const url = await uploadFile(selectedImage, 'image')
      const senderName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
      const { data: newMsg, error } = await supabase.from('messages').insert({
        conversation_id: selectedConversation.id,
        sender_id: user.id,
        sender_name: senderName,
        content: url,
        message_type: 'image',
      }).select(`*, sender:users(id, name, email, image, is_online)`).single()

      if (error) throw error

      await supabase.channel(`messages-${selectedConversation.id}`).send({
        type: 'broadcast',
        event: 'new_message',
        payload: newMsg,
      })

      setSelectedImage(null)
    } catch (err) {
      toast.error('Failed to send image')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendVideo = async () => {
    if (!selectedVideo || !selectedConversation || !user) return
    setIsLoading(true)
    try {
      const url = await uploadFile(selectedVideo, 'video')
      const senderName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'
      const { data: newMsg, error } = await supabase.from('messages').insert({
        conversation_id: selectedConversation.id,
        sender_id: user.id,
        sender_name: senderName,
        content: url,
        message_type: 'video',
      }).select(`*, sender:users(id, name, email, image, is_online)`).single()

      if (error) throw error

      await supabase.channel(`messages-${selectedConversation.id}`).send({
        type: 'broadcast',
        event: 'new_message',
        payload: newMsg,
      })

      setSelectedVideo(null)
    } catch (err) {
      toast.error('Failed to send video')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <input
        type="file"
        ref={imageInput}
        accept="image/*"
        onChange={(e) => setSelectedImage(e.target.files![0])}
        hidden
      />
      <input
        type="file"
        ref={videoInput}
        accept="video/mp4"
        onChange={(e) => setSelectedVideo(e.target?.files![0])}
        hidden
      />

      {selectedImage && (
        <MediaImageDialog
          isOpen={selectedImage !== null}
          onClose={() => setSelectedImage(null)}
          selectedImage={selectedImage}
          isLoading={isLoading}
          handleSendImage={handleSendImage}
        />
      )}

      {selectedVideo && (
        <MediaVideoDialog
          isOpen={selectedVideo !== null}
          onClose={() => setSelectedVideo(null)}
          selectedVideo={selectedVideo}
          isLoading={isLoading}
          handleSendVideo={handleSendVideo}
        />
      )}

      <DropdownMenu>
        <DropdownMenuTrigger>
          <Plus className="text-gray-600 dark:text-gray-400" />
        </DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => imageInput.current!.click()}>
            <ImageIcon size={18} className="mr-1" /> Photo
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => videoInput.current!.click()}>
            <Video size={20} className="mr-1" />
            Video
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
export default MediaDropdown

type MediaImageDialogProps = {
  isOpen: boolean
  onClose: () => void
  selectedImage: File
  isLoading: boolean
  handleSendImage: () => void
}

const MediaImageDialog = ({ isOpen, onClose, selectedImage, isLoading, handleSendImage }: MediaImageDialogProps) => {
  const [renderedImage, setRenderedImage] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedImage) return
    const reader = new FileReader()
    reader.onload = (e) => setRenderedImage(e.target?.result as string)
    reader.readAsDataURL(selectedImage)
  }, [selectedImage])

  return (
    <Dialog open={isOpen} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent>
        <DialogDescription className="flex flex-col gap-10 justify-center items-center">
          {renderedImage && <img src={renderedImage} width={300} height={300} alt="selected image" />}
          <Button className="w-full" disabled={isLoading} onClick={handleSendImage}>
            {isLoading ? 'Sending...' : 'Send'}
          </Button>
        </DialogDescription>
      </DialogContent>
    </Dialog>
  )
}

type MediaVideoDialogProps = {
  isOpen: boolean
  onClose: () => void
  selectedVideo: File
  isLoading: boolean
  handleSendVideo: () => void
}

const MediaVideoDialog = ({ isOpen, onClose, selectedVideo, isLoading, handleSendVideo }: MediaVideoDialogProps) => {
  const renderedVideo = URL.createObjectURL(new Blob([selectedVideo], { type: 'video/mp4' }))

  return (
    <Dialog open={isOpen} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent>
        <DialogDescription>Video</DialogDescription>
        <div className="w-full">
          {renderedVideo && <ReactPlayer url={renderedVideo} controls width="100%" />}
        </div>
        <Button className="w-full" disabled={isLoading} onClick={handleSendVideo}>
          {isLoading ? 'Sending...' : 'Send'}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
