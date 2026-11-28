import { useState, useEffect, useRef } from 'react'
import { PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react'
import { User, Conversation } from '../types'

interface Props {
  conversation: Conversation
  currentUser: User
  callType: 'voice' | 'video'
  onClose: () => void
}

export default function CallModal({ conversation, currentUser, callType, onClose }: Props) {
  const [callStatus, setCallStatus] = useState<'ringing' | 'connected' | 'ended'>('ringing')
  const [callDuration, setCallDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [isVideoOff, setIsVideoOff] = useState(false)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<any>(null)

  function formatDuration(sec: number): string {
    const mins = Math.floor(sec / 60)
    const secs = sec % 60
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  useEffect(() => {
    let localStream: MediaStream | null = null

    async function initMedia() {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: callType === 'video',
        })
        streamRef.current = localStream
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream
        }

        // Simulate connecting after 2.5s ring
        setTimeout(() => {
          setCallStatus('connected')
          timerRef.current = setInterval(() => {
            setCallDuration((prev) => prev + 1)
          }, 1000)
        }, 2500)
      } catch (err) {
        console.warn('Microphone/Camera access not available or denied:', err)
        // Still connect in mock voice mode
        setTimeout(() => {
          setCallStatus('connected')
          timerRef.current = setInterval(() => {
            setCallDuration((prev) => prev + 1)
          }, 1000)
        }, 2000)
      }
    }

    initMedia()

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
    }
  }, [callType])

  function toggleMute() {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled
        setIsMuted(!audioTrack.enabled)
      }
    } else {
      setIsMuted(!isMuted)
    }
  }

  function toggleVideo() {
    if (streamRef.current && callType === 'video') {
      const videoTrack = streamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled
        setIsVideoOff(!videoTrack.enabled)
      }
    } else {
      setIsVideoOff(!isVideoOff)
    }
  }

  function handleHangup() {
    setCallStatus('ended')
    if (timerRef.current) clearInterval(timerRef.current)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
    }
    setTimeout(onClose, 500)
  }

  return (
    <div className="call-modal-overlay">
      <div className={`call-container ${callType === 'video' ? 'video-call' : 'voice-call'}`}>
        {/* Header */}
        <div className="call-header">
          <span className="call-encryption-badge">Secure call</span>
          <h2 className="call-peer-name">{conversation.name}</h2>
          <span className="call-status-text">
            {callStatus === 'ringing'
              ? 'Ringing...'
              : callStatus === 'connected'
              ? formatDuration(callDuration)
              : 'Call ended'}
          </span>
        </div>

        {/* Video or Avatar Display */}
        {callType === 'video' ? (
          <div className="call-video-grid">
            {/* Remote simulated view */}
            <div className="remote-video-box">
              <img
                className="call-avatar-large"
                src={conversation.image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${conversation.name}`}
                alt={conversation.name}
              />
              <span className="remote-peer-label">{conversation.name}</span>
            </div>

            {/* Local video feed */}
            <div className="local-video-box">
              {!isVideoOff ? (
                <video ref={localVideoRef} autoPlay muted playsInline className="local-video-feed" />
              ) : (
                <div className="video-off-placeholder">Camera off</div>
              )}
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
            className={`call-action-btn ${isMuted ? 'active-red' : ''}`}
            onClick={toggleMute}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
          </button>

          {callType === 'video' && (
            <button
              className={`call-action-btn ${isVideoOff ? 'active-red' : ''}`}
              onClick={toggleVideo}
              title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {isVideoOff ? <VideoOff size={22} aria-hidden="true" /> : <Video size={22} aria-hidden="true" />}
            </button>
          )}

          <button className="call-hangup-btn" onClick={handleHangup} title="End call">
            <PhoneOff size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
