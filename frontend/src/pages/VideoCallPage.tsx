import { randomID } from '@/lib/utils'
import { ZegoUIKitPrebuilt } from '@zegocloud/zego-uikit-prebuilt'
import { useAuth } from '@/context/AuthContext'
import { Video } from 'lucide-react'

function getUrlParams(url = window.location.href) {
  const urlStr = url.split('?')[1]
  return new URLSearchParams(urlStr)
}

export default function VideoUIKit() {
  const roomID = getUrlParams().get('roomID') || randomID(5)
  const { user } = useAuth()

  const appID = parseInt(import.meta.env.VITE_ZEGOCLOUD_APP_ID || '0')
  const serverSecret = import.meta.env.VITE_ZEGOCLOUD_SERVER_SECRET || ''

  const myMeeting = (element: HTMLDivElement | null) => {
    if (!element) return
    if (!appID || !serverSecret) return

    const initMeeting = async () => {
      const username =
        user?.user_metadata?.full_name ||
        user?.email?.split('@')[0] ||
        'User'

      const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
        appID,
        serverSecret,
        roomID,
        user?.id || randomID(5),
        username
      )

      const zp = ZegoUIKitPrebuilt.create(kitToken)
      zp.joinRoom({
        container: element,
        sharedLinks: [
          {
            name: 'Personal link',
            url:
              window.location.protocol +
              '//' +
              window.location.host +
              window.location.pathname +
              '?roomID=' +
              roomID,
          },
        ],
        scenario: {
          mode: ZegoUIKitPrebuilt.GroupCall,
        },
      })
    }
    initMeeting()
  }

  if (!appID || !serverSecret) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background text-foreground p-6">
        <div className="max-w-md w-full bg-card p-8 rounded-xl shadow-lg border text-center space-y-4">
          <div className="w-16 h-16 bg-green-primary/10 rounded-full flex items-center justify-center mx-auto text-green-primary">
            <Video size={32} />
          </div>
          <h2 className="text-2xl font-bold">Video Calling Setup</h2>
          <p className="text-sm text-muted-foreground">
            To enable 1-on-1 and group video calls, get free credentials from{' '}
            <a href="https://zegocloud.com" target="_blank" rel="noreferrer" className="text-green-primary underline font-medium">
              ZegoCloud
            </a>{' '}
            and add them to your <code className="bg-muted px-1.5 py-0.5 rounded text-xs">.env</code> file:
          </p>
          <div className="bg-muted p-3 rounded-lg text-left text-xs font-mono text-muted-foreground space-y-1">
            <p>VITE_ZEGOCLOUD_APP_ID=your_app_id</p>
            <p>VITE_ZEGOCLOUD_SERVER_SECRET=your_server_secret</p>
          </div>
          <a
            href="/"
            className="inline-block mt-4 text-sm bg-green-primary text-white font-medium px-4 py-2 rounded-lg hover:bg-green-primary/90 transition-colors"
          >
            Back to Chats
          </a>
        </div>
      </div>
    )
  }

  return <div className="myCallContainer video-call-fullscreen" ref={myMeeting}></div>
}
