import { useEffect, useRef, useState } from 'react'
import { Camera, X, RotateCcw, Send, RefreshCw, Image as ImageIcon } from 'lucide-react'

interface Props {
  onCapture: (file: File) => void
  onClose: () => void
}

export default function CameraModal({ onCapture, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fallbackInputRef = useRef<HTMLInputElement | null>(null)

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment')
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null)
  const [cameraError, setCameraError] = useState<string>('')
  const [loading, setLoading] = useState(true)

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    let cancelled = false

    async function startCamera() {
      stopStream()
      setLoading(true)
      setCameraError('')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            err?.name === 'NotAllowedError'
              ? 'Camera permission denied. Allow camera access or pick a photo below.'
              : 'No camera detected on this device. You can choose a photo below.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (!capturedUrl) {
      startCamera()
    }

    return () => {
      cancelled = true
      stopStream()
    }
  }, [facingMode, capturedUrl])

  useEffect(() => {
    return () => {
      if (capturedUrl) URL.revokeObjectURL(capturedUrl)
      stopStream()
    }
  }, [])

  function handleCapture() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    const width = video.videoWidth || 1280
    const height = video.videoHeight || 720
    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, width, height)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        if (capturedUrl) URL.revokeObjectURL(capturedUrl)
        setCapturedBlob(blob)
        setCapturedUrl(URL.createObjectURL(blob))
        stopStream()
      },
      'image/jpeg',
      0.9
    )
  }

  function handleRetake() {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl)
    setCapturedUrl(null)
    setCapturedBlob(null)
  }

  function handleSend() {
    if (!capturedBlob) return
    const file = new File([capturedBlob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' })
    onCapture(file)
    onClose()
  }

  function handleFallbackSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    onCapture(file)
    onClose()
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) {
      stopStream()
      onClose()
    }
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-box camera-modal-box">
        <div className="modal-header">
          <span className="modal-title camera-modal-title">
            <Camera size={18} aria-hidden="true" /> Camera
          </span>
          <button
            type="button"
            className="modal-close-btn"
            onClick={() => {
              stopStream()
              onClose()
            }}
            aria-label="Close camera"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="camera-stage">
          {cameraError ? (
            <div className="camera-fallback-box">
              <Camera size={36} aria-hidden="true" />
              <p>{cameraError}</p>
              <button
                type="button"
                className="btn-primary camera-upload-btn"
                onClick={() => fallbackInputRef.current?.click()}
              >
                <ImageIcon size={16} aria-hidden="true" /> Take / Choose Photo
              </button>
            </div>
          ) : capturedUrl ? (
            <img src={capturedUrl} alt="Captured preview" className="camera-preview-img" />
          ) : (
            <>
              {loading && <div className="camera-loading-overlay">Starting camera…</div>}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`camera-video-feed ${facingMode === 'user' ? 'mirrored' : ''}`}
              />
            </>
          )}
          <canvas ref={canvasRef} className="hidden-file-input" />
          <input
            ref={fallbackInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden-file-input"
            onChange={handleFallbackSelect}
          />
        </div>

        <div className="camera-controls">
          {capturedUrl ? (
            <>
              <button type="button" className="btn-secondary" onClick={handleRetake}>
                <RotateCcw size={16} aria-hidden="true" /> Retake
              </button>
              <button type="button" className="btn-primary camera-send-btn" onClick={handleSend}>
                <Send size={16} aria-hidden="true" /> Send Photo
              </button>
            </>
          ) : !cameraError ? (
            <>
              <button
                type="button"
                className="camera-secondary-btn"
                onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
                title="Switch camera"
                aria-label="Switch camera"
              >
                <RefreshCw size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="camera-shutter-btn"
                onClick={handleCapture}
                disabled={loading}
                aria-label="Capture photo"
                title="Take photo"
              >
                <span className="camera-shutter-inner" />
              </button>
              <button
                type="button"
                className="camera-secondary-btn"
                onClick={() => fallbackInputRef.current?.click()}
                title="Choose from device"
                aria-label="Choose from device"
              >
                <ImageIcon size={18} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
