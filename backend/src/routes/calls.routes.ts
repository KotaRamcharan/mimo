import crypto from 'crypto'
import { Router, Request, Response } from 'express'
import { supabaseAdmin, ZEGOCLOUD_APP_ID, ZEGOCLOUD_SERVER_SECRET } from '../config.js'

export const callsRouter = Router()

function getAesAlgorithm(secretBytes: number): 'aes-128-cbc' | 'aes-192-cbc' | 'aes-256-cbc' | null {
  if (secretBytes === 16) return 'aes-128-cbc'
  if (secretBytes === 24) return 'aes-192-cbc'
  if (secretBytes === 32) return 'aes-256-cbc'
  return null
}

function makeRandomIv(length = 16): string {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyz'
  const bytes = crypto.randomBytes(length)
  let iv = ''
  for (let i = 0; i < length; i++) {
    iv += chars[bytes[i] % chars.length]
  }
  return iv
}

/**
 * Generates a ZegoCloud token04 string purely on the server so ZEGOCLOUD_SERVER_SECRET
 * never leaves the backend or enters the frontend bundle.
 */
export function generateZegoToken04(appId: number, serverSecret: string, userId: string, effectiveSeconds = 7200): string {
  const keyBuf = Buffer.from(serverSecret, 'utf8')
  const algorithm = getAesAlgorithm(keyBuf.length)
  if (!algorithm) {
    throw new Error('Invalid ZegoCloud server secret length')
  }

  const nowSec = Math.floor(Date.now() / 1000)
  const expire = nowSec + effectiveSeconds
  const nonce = crypto.randomInt(1, 2147483647)

  const payload = JSON.stringify({
    app_id: appId,
    user_id: userId,
    nonce,
    ctime: nowSec,
    expire,
  })

  const ivStr = makeRandomIv(16)
  const ivBuf = Buffer.from(ivStr, 'utf8')
  const cipher = crypto.createCipheriv(algorithm, keyBuf, ivBuf)
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()])

  const packet = Buffer.allocUnsafe(28 + encrypted.length)
  packet.writeBigInt64BE(BigInt(expire), 0)
  packet.writeUInt16BE(ivBuf.length, 8)
  ivBuf.copy(packet, 10)
  packet.writeUInt16BE(encrypted.length, 26)
  encrypted.copy(packet, 28)

  return '04' + packet.toString('base64')
}

/**
 * POST /api/calls/token
 * Body: { userId: string, roomId: string }
 * Returns { configured: true, appId, token } or { configured: false } when not configured.
 */
callsRouter.post('/token', async (req: Request, res: Response) => {
  try {
    const cleanUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : ''
    const rawRoomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : ''
    const cleanRoomId = rawRoomId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128)

    if (!cleanUserId || !cleanRoomId) {
      return res.status(400).json({ error: 'userId and roomId are required' })
    }

    const secretBytes = Buffer.byteLength(ZEGOCLOUD_SERVER_SECRET, 'utf8')
    if (!ZEGOCLOUD_APP_ID || ZEGOCLOUD_APP_ID <= 0 || !getAesAlgorithm(secretBytes)) {
      return res.json({ configured: false })
    }

    const { data: user, error: userErr } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('id', cleanUserId)
      .maybeSingle()

    if (userErr) {
      return res.status(500).json({ error: 'Failed to verify user' })
    }
    if (!user) {
      return res.status(403).json({ error: 'User not authorized for calling' })
    }

    const token = generateZegoToken04(ZEGOCLOUD_APP_ID, ZEGOCLOUD_SERVER_SECRET, cleanUserId)
    return res.json({
      configured: true,
      appId: ZEGOCLOUD_APP_ID,
      token,
    })
  } catch {
    return res.status(500).json({ error: 'Failed to generate call token' })
  }
})
