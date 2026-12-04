import { useState, useEffect, useRef } from 'react'
import { PhoneOff, Mic, MicOff, Video, VideoOff, X } from 'lucide-react'
import type { ZegoUIKitPrebuilt as ZegoUIKitPrebuiltType } from '@zegocloud/zego-uikit-prebuilt'
import { User, Conversation } from '../types'
import { api } from '../services/api'
import { getSocket, emitCallInvite, emitCallCancel, emitCallEnd } from '../services/socket'

interface Props {
  conversation: Conversation
  currentUser: User
  callType: 'voice' | 'video'
  roomId?: string
  isIncoming?: boolean
  onClose: () => void
}

export default function CallModal({
  conversation,
  currentUser,
  callType,
  roomId,
  isIncoming = false,
  onClose,
}: Props) {
  const activeRoomId = (roomId || `mino-${conversation.id}`).replace(/[^a-zA-Z0-9_-]/g, '')
  const [callMode, setCallMode] = useState<'loading' | 'zego' | 'fallback'>('loading')

  const [callStatus, setCallStatus] = useState<'ringing' | 'connected' | 'declined' | 'ended'>(
    isIncoming ? 'connected' : 'ringing'
  )
  const [callDuration, setCallDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)

  const zegoContainerRef = useRef<HTMLDivElement | null>(null)
  const zegoInstanceRef = useRef<ZegoUIKitPrebuiltType | null>(null)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const closedRef = useRef(false)

  function formatDuration(sec: number): string {
    const mins = Math.floor(sec / 60)
    const secs = sec % 60
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  function cleanupResources() {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (zegoInstanceRef.current) {
      try {
        zegoInstanceRef.current.destroy()
      } catch { }
      zegoInstanceRef.current = null
    }
  }

  function handleHangup() {
    if (closedRef.current) return
    closedRef.current = true
    setCallStatus('ended')

    if (!isIncoming && callStatus === 'ringing') {
      const calleeIds = conversation.participants.filter((id) => id !== currentUser.id)
      emitCallCancel(calleeIds, activeRoomId)
    } else {
      emitCallEnd(conversation.id, activeRoomId)
    }

    cleanupResources()
    setTimeout(onClose, 250)
  }

  // Signaling: invite peers if outgoing, and listen for accept/reject/end
  useEffect(() => {
    const socket = getSocket()
    const calleeIds = conversation.participants.filter((id) => id !== currentUser.id)

    if (!isIncoming && calleeIds.length > 0) {
      emitCallInvite({
        conversationId: conversation.id,
        roomId: activeRoomId,
        callType,
        callerName: currentUser.name,
        callerImage: currentUser.image,
        calleeIds,
        conversationName: conversation.name,
      })
    }

    const onAccepted = ({ roomId: rId }: { roomId: string }) => {
      if (rId !== activeRoomId) return
      setCallStatus('connected')
      if (!timerRef.current) {
        timerRef.current = setInterval(() => setCallDuration((p) => p + 1), 1000)
      }
    }

    const onRejected = ({ roomId: rId }: { roomId: string }) => {
      if (rId !== activeRoomId) return
      setCallStatus('declined')
      cleanupResources()
      setTimeout(() => {
        if (!closedRef.current) {
          closedRef.current = true
          onClose()
        }
      }, 1400)
    }

    const onEnded = ({ roomId: rId }: { roomId: string }) => {
      if (rId !== activeRoomId) return
      handleHangup()
    }

    socket.on('call:accepted', onAccepted)
    socket.on('call:rejected', onRejected)
    socket.on('call:ended', onEnded)

    return () => {
      socket.off('call:accepted', onAccepted)
      socket.off('call:rejected', onRejected)
      socket.off('call:ended', onEnded)
    }
  }, [activeRoomId, callType, conversation.id, currentUser.id, isIncoming])

  // Initialize ZegoCloud UIKit lazily via backend-issued token, or fall back to local preview
  useEffect(() => {
    let cancelled = false

    async function initZegoCall() {
      try {
        const tokenRes = await api.getCallToken(currentUser.id, activeRoomId)
        if (cancelled) return

        if (tokenRes.configured && tokenRes.appId && tokenRes.token && zegoContainerRef.current) {
          setCallMode('zego')
          const { ZegoUIKitPrebuilt } = await import('@zegocloud/zego-uikit-prebuilt')
          if (cancelled || !zegoContainerRef.current) return

          const kitToken = ZegoUIKitPrebuilt.generateKitTokenForProduction(
            tokenRes.appId,
            tokenRes.token,
            activeRoomId,
            currentUser.id,
            currentUser.name || 'User'
          )
          const zp = ZegoUIKitPrebuilt.create(kitToken)
          zegoInstanceRef.current = zp

          const isDesktopOrTablet = typeof window !== 'undefined' && window.innerWidth >= 768

          zp.joinRoom({
            container: zegoContainerRef.current,
            scenario: {
              mode: conversation.is_group
                ? ZegoUIKitPrebuilt.GroupCall
                : ZegoUIKitPrebuilt.OneONoneCall,
            },
            layout: 'Auto',
            showPreJoinView: false,
            turnOnMicrophoneWhenJoining: true,
            turnOnCameraWhenJoining: callType === 'video',
            showMyCameraToggleButton: true,
            showMyMicrophoneToggleButton: true,
            showAudioVideoSettingsButton: isDesktopOrTablet,
            showScreenSharingButton: callType === 'video' && isDesktopOrTablet,
            showTextChat: false,
            showUserList: false,
            showLeavingView: false,
            showLeaveRoomConfirmDialog: false,
            onJoinRoom: () => {
              if (!isIncoming) {
                setCallStatus('connected')
              }
            },
            onLeaveRoom: () => {
              handleHangup()
            },
          })
          return
        }
      } catch (err) {
        console.error('ZegoCloud initialization error:', err)
      }

      if (!cancelled) {
        setCallMode('fallback')
      }
    }

    initZegoCall()

    return () => {
      cancelled = true
      cleanupResources()
    }
  }, [activeRoomId, callType, conversation.is_group, currentUser.id, currentUser.name, isIncoming])

  // Local media preview fallback when live backend calling is not configured
  useEffect(() => {
    if (callMode !== 'fallback') return
    let cancelled = false

    async function initLocalPreview() {
      try {
        const localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: callType === 'video',
        })
        if (cancelled) {
          localStream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = localStream
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream
        }
      } catch (err) {
        console.warn('Microphone/Camera access not available or denied:', err)
      }
    }

    initLocalPreview()
    return () => {
      cancelled = true
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }
  }, [callMode, callType])

  function toggleMute() {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsMuted(!audioTrack.enabled)
        return
      }
    }
    setIsMuted((prev) => !prev)
  }

  function toggleVideo() {
    if (streamRef.current && callType === 'video') {
      const videoTrack = streamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsVideoOff(!videoTrack.enabled)
        return
      }
    }
    setIsVideoOff((prev) => !prev)
  }

  if (callMode !== 'fallback') {
    return (
      <div className="call-modal-overlay call-fullscreen">
        <div className={`zego-call-shell ${callType === 'video' ? 'video-fullscreen' : ''}`}>
          <div className="zego-call-topbar floating">
            <span className="call-encryption-badge zego-call-badge-text">
              {callType === 'video' ? 'Video Call' : 'Voice Call'} · {conversation.name}
            </span>
            <button
              type="button"
              className="modal-close-btn"
              onClick={handleHangup}
              title="End call"
              aria-label="End call"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          {callStatus === 'declined' ? (
            <div className="call-declined-banner">Call was declined</div>
          ) : (
            <div ref={zegoContainerRef} className="zego-call-container" />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`call-modal-overlay ${callType === 'video' ? 'call-fullscreen' : ''}`}>
      <div className={`call-container ${callType === 'video' ? 'video-call video-fullscreen' : 'voice-call'}`}>
        {/* Header */}
        <div className={`call-header ${callType === 'video' ? 'call-header-overlay' : ''}`}>
          <span className="call-encryption-badge">
            {callType === 'video' ? 'Video call' : 'Voice call'}
          </span>
          <h2 className="call-peer-name">{conversation.name}</h2>
          <span className="call-status-text">
            {callStatus === 'ringing'
              ? 'Ringing…'
              : callStatus === 'declined'
                ? 'Call declined'
                : callStatus === 'connected'
                  ? formatDuration(callDuration)
                  : 'Call ended'}
          </span>
          <p className="call-config-hint">
            Live calling requires ZegoCloud credentials configured on the backend server.
          </p>
        </div>

        {/* Video or Avatar Display */}
        {callType === 'video' ? (
          <div className="call-video-grid fullscreen">
            {!isVideoOff ? (
              <video ref={localVideoRef} autoPlay muted playsInline className="fullscreen-local-feed" />
            ) : (
              <div className="remote-video-box">
                <img
                  className="call-avatar-large"
                  src={conversation.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${conversation.name}`}
                  alt={conversation.name}
                />
                <span className="remote-peer-label">Camera is off</span>
              </div>
            )}

            <div className="remote-peer-chip">
              <img
                className="remote-peer-chip-avatar"
                src={conversation.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${conversation.name}`}
                alt={conversation.name}
              />
              <span>{conversation.name}</span>
            </div>
          </div>
        ) : (
          <div className="call-avatar-center">
            <div className={`call-avatar-pulse ${callStatus === 'ringing' ? 'pulsing' : ''}`}>
              <img
                className="call-avatar-voice"
                src={conversation.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${conversation.name}`}
                alt={conversation.name}
              />
            </div>
          </div>
        )}

        {/* Call Controls */}
        <div className="call-controls-bar">
          <button
            type="button"
            className={`call-action-btn ${isMuted ? 'active-red' : ''}`}
            onClick={toggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
          </button>

          {callType === 'video' && (
            <button
              type="button"
              className={`call-action-btn ${isVideoOff ? 'active-red' : ''}`}
              onClick={toggleVideo}
              title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {isVideoOff ? <VideoOff size={22} aria-hidden="true" /> : <Video size={22} aria-hidden="true" />}
            </button>
          )}

          <button type="button" className="call-hangup-btn" onClick={handleHangup} title="End call">
            <PhoneOff size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
