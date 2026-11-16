import express from 'express'
import cors from 'cors'
import { PORT, CLIENT_URL } from './config.js'
import { authRouter } from './routes/auth.routes.js'
import { conversationsRouter } from './routes/conversations.routes.js'
import { messagesRouter } from './routes/messages.routes.js'
import { usersRouter } from './routes/users.routes.js'

const app = express()

// Middleware
app.use(cors({
  origin: [CLIENT_URL, 'http://localhost:5173', 'http://localhost:5174'],
  credentials: true,
}))
app.use(express.json())

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'whatsapp-clone-backend', timestamp: new Date().toISOString() })
})

// Routes
app.use('/api/auth', authRouter)
app.use('/api/demo-login', authRouter)
app.use('/api/conversations', conversationsRouter)
app.use('/api/messages', messagesRouter)
app.use('/api/users', usersRouter)

app.listen(PORT, () => {
  console.log(`🚀 WhatsApp Clone Backend running on http://localhost:${PORT}`)
})
