import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const mediaRouter = Router()

/**
 * Upload media file (base64) to Supabase Storage 'media' bucket
 * POST /api/upload
 */
mediaRouter.post('/', async (req: Request, res: Response) => {
  const { fileName, fileType, base64Data, userId } = req.body

  if (!base64Data || !fileName) {
    return res.status(400).json({ error: 'fileName and base64Data are required' })
  }

  try {
    // Strip data URL header if present (e.g. data:image/png;base64,...)
    const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '')
    const buffer = Buffer.from(cleanBase64, 'base64')

    // SECURITY: Limit maximum upload size to 25MB to prevent memory exhaustion / DoS
    const MAX_FILE_SIZE = 25 * 1024 * 1024
    if (buffer.length > MAX_FILE_SIZE) {
      return res.status(413).json({ error: 'File size exceeds maximum allowed limit (25MB)' })
    }

    // Sanitize file name to prevent path traversal or special characters
    const cleanName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const storagePath = `${userId ? userId.replace(/[^a-zA-Z0-9-]/g, '') : 'anon'}/${Date.now()}_${cleanName}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from('media')
      .upload(storagePath, buffer, {
        contentType: fileType || 'application/octet-stream',
        upsert: true,
      })

    if (uploadError) throw uploadError

    const { data: publicData } = supabaseAdmin.storage
      .from('media')
      .getPublicUrl(storagePath)

    return res.json({
      url: publicData.publicUrl,
      fileName,
      fileType,
      size: buffer.length,
      storagePath,
    })
  } catch (err: any) {
    console.error('Media upload error:', err)
    return res.status(500).json({ error: err.message || 'Upload failed' })
  }
})
