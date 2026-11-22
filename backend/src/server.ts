import express from 'express'
import { createServer } from 'http'
import { Server as SocketServer } from 'socket.io'
import cors from 'cors'
import { PORT, CLIENT_URL } from './config.js'
import { authRouter } from './routes/auth.routes.js'
import { conversationsRouter } from './routes/conversations.routes.js'
import { messagesRouter } from './routes/messages.routes.js'
import { usersRouter } from './routes/users.routes.js'
import { mediaRouter } from './routes/media.routes.js'
import { setupSocketHandlers } from './socket/index.js'

const app = express()
const httpServer = createServer(app)

// ── Socket.IO ────────────────────────────────────────────────
export const io = new SocketServer(httpServer, {
  cors: {
    origin: [CLIENT_URL, 'http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})

setupSocketHandlers(io)

// ── Express Middleware ───────────────────────────────────────
app.use(cors({
  origin: [CLIENT_URL, 'http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
}))
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// ── Health ───────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'mimo-backend', timestamp: new Date().toISOString() })
})

// ── REST Routes ──────────────────────────────────────────────
app.use('/api/auth', authRouter)
app.use('/api/conversations', conversationsRouter)
app.use('/api/messages', messagesRouter)
app.use('/api/users', usersRouter)
app.use('/api/upload', mediaRouter)

// ── Start ────────────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`🚀 Mimo Backend running on http://localhost:${PORT}`)
  console.log(`🔌 Socket.IO ready`)
})
