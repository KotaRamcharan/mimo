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

    const cleanName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_')
    const storagePath = `${userId || 'anon'}/${Date.now()}_${cleanName}`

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
