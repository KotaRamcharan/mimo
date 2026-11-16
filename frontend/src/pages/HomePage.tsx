import LeftPanel from '@/components/home/left-panel'
import RightPanel from '@/components/home/right-panel'

export default function HomePage() {
  return (
    <main className="m-5">
      <div className="flex overflow-hidden h-[calc(100vh-50px)] max-w-[1700px] mx-auto bg-left-panel rounded-xl border border-gray-300 dark:border-gray-800 shadow-2xl">
        {/* Green background decorator for Light Mode */}
        <div className="fixed top-0 left-0 w-full h-36 bg-green-primary dark:bg-transparent -z-30" />
        <LeftPanel />
        <RightPanel />
      </div>
    </main>
  )
}

