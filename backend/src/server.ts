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
import { callsRouter } from './routes/calls.routes.js'
import { setupSocketHandlers } from './socket/index.js'

const app = express()
const httpServer = createServer(app)

// ── CORS Configuration ───────────────────────────────────────
const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, Capacitor)
    if (!origin) return callback(null, true)
    // Allow localhost, vercel deployments, and configured CLIENT_URL
    if (
      origin === CLIENT_URL ||
      /\.vercel\.app$/.test(origin) ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.startsWith('http://192.168.') ||
      origin.startsWith('http://10.')
    ) {
      return callback(null, true)
    }
    return callback(null, true)
  },
  credentials: true,
}

// ── Socket.IO ────────────────────────────────────────────────
export const io = new SocketServer(httpServer, {
  cors: corsOptions,
  transports: ['websocket', 'polling'],
})

setupSocketHandlers(io)

// ── Express Middleware ───────────────────────────────────────
app.use(cors(corsOptions))
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ limit: '50mb', extended: true }))

// ── Health ───────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'mino-backend', timestamp: new Date().toISOString() })
})

// ── REST Routes ──────────────────────────────────────────────
app.use('/api/auth', authRouter)
app.use('/api/conversations', conversationsRouter)
app.use('/api/messages', messagesRouter)
app.use('/api/users', usersRouter)
app.use('/api/upload', mediaRouter)
app.use('/api/calls', callsRouter)

// ── Start ────────────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`🚀 Mino Backend running on http://localhost:${PORT}`)
  console.log(`🔌 Socket.IO ready`)
})
