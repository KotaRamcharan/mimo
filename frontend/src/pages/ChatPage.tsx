import { useState, useEffect } from 'react'
import { MessageCircle, Zap, Video, Mic, Phone, PhoneOff } from 'lucide-react'
import { Conversation, User } from '../types'
import Sidebar from '../components/Sidebar'
import ChatWindow from '../components/ChatWindow'
import CallModal from '../components/CallModal'
import { getSocket, emitCallAccept, emitCallReject } from '../services/socket'

interface IncomingCallData {
  conversationId: string
  roomId: string
  callType: 'voice' | 'video'
  callerId: string
  callerName: string
  callerImage?: string | null
  conversationName?: string
}

interface Props {
  currentUser: User
  onLogout: () => void
  onUserUpdated: (user: User) => void
}

export default function ChatPage({ currentUser, onLogout, onUserUpdated }: Props) {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null)
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null)
  const [acceptedCall, setAcceptedCall] = useState<{
    conversation: Conversation
    callType: 'voice' | 'video'
    roomId: string
  } | null>(null)

  useEffect(() => {
    document.title = selectedConversation
      ? `${selectedConversation.name} · Mino`
      : 'Mino — Chats'
  }, [selectedConversation?.id, selectedConversation?.name])

  // Listen globally for incoming / canceled calls
  useEffect(() => {
    const socket = getSocket()

    const handleIncoming = (data: IncomingCallData) => {
      setIncomingCall(data)
    }

    const handleCanceled = ({ roomId }: { roomId: string }) => {
      setIncomingCall((prev) => (prev?.roomId === roomId ? null : prev))
    }

    socket.on('call:incoming', handleIncoming)
    socket.on('call:canceled', handleCanceled)

    return () => {
      socket.off('call:incoming', handleIncoming)
      socket.off('call:canceled', handleCanceled)
    }
  }, [currentUser.id])

  function handleAcceptCall() {
    if (!incomingCall) return
    emitCallAccept(incomingCall.callerId, incomingCall.roomId, incomingCall.callType)

    const convForCall: Conversation =
      selectedConversation && selectedConversation.id === incomingCall.conversationId
        ? selectedConversation
        : {
            id: incomingCall.conversationId,
            name: incomingCall.conversationName || incomingCall.callerName,
            image: incomingCall.callerImage || null,
            participants: [currentUser.id, incomingCall.callerId],
          }

    setAcceptedCall({
      conversation: convForCall,
      callType: incomingCall.callType,
      roomId: incomingCall.roomId,
    })
    setIncomingCall(null)
  }

  function handleDeclineCall() {
    if (!incomingCall) return
    emitCallReject(incomingCall.callerId, incomingCall.roomId)
    setIncomingCall(null)
  }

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

      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="incoming-call-overlay" role="dialog" aria-modal="true" aria-label="Incoming call">
          <div className="incoming-call-card">
            <img
              src={
                incomingCall.callerImage ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${incomingCall.callerName}`
              }
              alt={incomingCall.callerName}
              className="incoming-call-avatar"
            />
            <div className="incoming-call-info">
              <span className="incoming-call-badge">
                {incomingCall.callType === 'video' ? 'Incoming Video Call' : 'Incoming Voice Call'}
              </span>
              <h3 className="incoming-call-name">{incomingCall.callerName}</h3>
            </div>
            <div className="incoming-call-actions">
              <button
                type="button"
                className="incoming-call-btn decline"
                onClick={handleDeclineCall}
                aria-label="Decline call"
                title="Decline"
              >
                <PhoneOff size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="incoming-call-btn accept"
                onClick={handleAcceptCall}
                aria-label="Accept call"
                title="Accept"
              >
                {incomingCall.callType === 'video' ? (
                  <Video size={20} aria-hidden="true" />
                ) : (
                  <Phone size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Accepted Call Modal */}
      {acceptedCall && (
        <CallModal
          conversation={acceptedCall.conversation}
          currentUser={currentUser}
          callType={acceptedCall.callType}
          roomId={acceptedCall.roomId}
          isIncoming
          onClose={() => setAcceptedCall(null)}
        />
      )}
    </div>
  )
}
