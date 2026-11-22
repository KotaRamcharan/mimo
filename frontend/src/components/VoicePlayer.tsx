import { useState, useRef, useEffect } from 'react'

interface Props {
  audioUrl: string
}

export default function VoicePlayer({ audioUrl }: Props) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1)
  const [duration, setDuration] = useState('0:00')
  const [currentTime, setCurrentTime] = useState('0:00')
  const audioRef = useRef<HTMLAudioElement | null>(null)

  function formatAudioTime(seconds: number): string {
    if (isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`
  }

  useEffect(() => {
    const audio = new Audio(audioUrl)
    audioRef.current = audio

    audio.onloadedmetadata = () => {
      setDuration(formatAudioTime(audio.duration))
    }

    audio.ontimeupdate = () => {
      if (audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100)
        setCurrentTime(formatAudioTime(audio.currentTime))
      }
    }

    audio.onended = () => {
      setIsPlaying(false)
      setProgress(0)
      setCurrentTime('0:00')
    }

    return () => {
      audio.pause()
      audio.src = ''
    }
  }, [audioUrl])

  function togglePlay() {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.playbackRate = speed
      audioRef.current.play().catch(console.error)
      setIsPlaying(true)
    }
  }

  function handleSpeedToggle() {
    const speeds: (1 | 1.5 | 2)[] = [1, 1.5, 2]
    const nextSpeed = speeds[(speeds.indexOf(speed) + 1) % speeds.length]
    setSpeed(nextSpeed)
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed
    }
  }

  return (
    <div className="voice-player">
      <button className="voice-play-btn" onClick={togglePlay} type="button">
        {isPlaying ? '⏸' : '▶'}
      </button>

      {/* Waveform graphic */}
      <div className="voice-waveform-area">
        <div className="voice-waveform-bars">
          {[40, 70, 30, 90, 60, 100, 50, 80, 45, 65, 85, 35, 75, 95, 55, 70, 40, 80].map((h, i) => {
            const barProgress = (i / 18) * 100
            const isFilled = progress >= barProgress
            return (
              <span
                key={i}
                className={`wave-bar ${isFilled ? 'filled' : ''}`}
                style={{ height: `${h}%` }}
              />
            )
          })}
        </div>
        <div className="voice-time-row">
          <span className="voice-time">{isPlaying ? currentTime : duration}</span>
        </div>
      </div>

      <button className="voice-speed-badge" onClick={handleSpeedToggle} type="button">
        {speed}x
      </button>
    </div>
  )
}
