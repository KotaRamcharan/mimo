import { getRelativeDateTime, isSameDay } from '@/lib/utils'
import { IMessage } from '@/store/chat-store'

type DateIndicatorProps = {
  message: IMessage
  previousMessage?: IMessage
}
const DateIndicator = ({ message, previousMessage }: DateIndicatorProps) => {
  const msgTime = new Date(message.created_at).getTime()
  const prevTime = previousMessage ? new Date(previousMessage.created_at).getTime() : null

  return (
    <>
      {!previousMessage || !prevTime || !isSameDay(prevTime, msgTime) ? (
        <div className="flex justify-center">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2 p-1 z-50 rounded-md bg-white dark:bg-gray-primary">
            {getRelativeDateTime(message, previousMessage)}
          </p>
        </div>
      ) : null}
    </>
  )
}
export default DateIndicator
