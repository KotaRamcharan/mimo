import { useState } from 'react'
import { Conversation, User } from '../types'
import Sidebar from '../components/Sidebar'
import ChatWindow from '../components/ChatWindow'

interface Props {
  currentUser: User
  onLogout: () => void
  onUserUpdated: (user: User) => void
}

export default function ChatPage({ currentUser, onLogout, onUserUpdated }: Props) {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)

  return (
    <div className={`app-container ${selectedConversation ? 'chat-open' : ''}`}>
      <Sidebar
        currentUser={currentUser}
        selectedConvId={selectedConversation?.id || null}
        onSelectConversation={setSelectedConversation}
        onLogout={onLogout}
        onUserUpdated={onUserUpdated}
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
          <div className="chat-placeholder-content">
            <div className="chat-placeholder-icon">💬</div>
            <div className="chat-placeholder-title">Mimo Web</div>
            <div className="chat-placeholder-subtitle">
              Send and receive real-time messages with voice &amp; video calls and media sharing.
            </div>
          </div>
          <div className="chat-placeholder-footer">
            🔒 End-to-end encrypted
          </div>
        </div>
      )}
    </div>
  )
}

