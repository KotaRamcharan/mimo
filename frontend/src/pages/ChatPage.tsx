import { useState } from 'react'
import { Conversation, User } from '../types'
import Sidebar from '../components/Sidebar'
import ChatWindow from '../components/ChatWindow'

interface Props {
  currentUser: User
  onLogout: () => void
}

export default function ChatPage({ currentUser, onLogout }: Props) {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)

  return (
    <div className={`app-container ${selectedConversation ? 'chat-open' : ''}`}>
      <Sidebar
        currentUser={currentUser}
        selectedConvId={selectedConversation?.id || null}
        onSelectConversation={setSelectedConversation}
        onLogout={onLogout}
      />

      {selectedConversation ? (
        <ChatWindow
          key={selectedConversation.id}
          conversation={selectedConversation}
          currentUser={currentUser}
          onBack={() => setSelectedConversation(null)}
        />
      ) : (
        <div className="chat-placeholder">
          <div className="chat-placeholder-icon">💬</div>
          <div className="chat-placeholder-title">WhatsApp Web Clone</div>
          <div className="chat-placeholder-subtitle">
            Select a conversation from the left panel or start a new chat.
          </div>
        </div>
      )}
    </div>
  )
}

