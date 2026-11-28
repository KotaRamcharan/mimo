import { useState } from 'react'
import { MessageCircle, Zap, Video, Mic } from 'lucide-react'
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
            <div className="chat-placeholder-icon-orb"><MessageCircle size={42} aria-hidden="true" /></div>
            <div className="chat-placeholder-title">Good conversations start here.</div>
            <div className="chat-placeholder-subtitle">
              A space for your people, your plans, and your everyday hellos. Select a conversation or start a new one to catch up.
            </div>
            <div className="chat-placeholder-features">
              <div className="feature-pill"><Zap size={16} aria-hidden="true" /> Real-time messages</div>
              <div className="feature-pill"><Video size={16} aria-hidden="true" /> Voice &amp; video</div>
              <div className="feature-pill"><Mic size={16} aria-hidden="true" /> Voice notes</div>
            </div>
          </div>
          <div className="chat-placeholder-footer">
            Less distance. More connection.
          </div>
        </div>
      )}
    </div>
  )
}
