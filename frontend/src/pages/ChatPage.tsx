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
            <div className="chat-placeholder-icon-orb">💬</div>
            <div className="chat-placeholder-title">Welcome to Mimo</div>
            <div className="chat-placeholder-subtitle">
              Connect and chat in real-time with end-to-end encrypted messaging, crystal-clear voice &amp; video calls, and instant media sharing.
            </div>
            <div className="chat-placeholder-features">
              <div className="feature-pill">⚡ Real-Time Sync</div>
              <div className="feature-pill">🔒 End-to-End Encrypted</div>
              <div className="feature-pill">📹 HD Voice &amp; Video</div>
              <div className="feature-pill">🎙️ Voice Notes</div>
            </div>
          </div>
          <div className="chat-placeholder-footer">
            🔒 Protected by 256-bit End-to-End Encryption
          </div>
        </div>
      )}
    </div>
  )
}
