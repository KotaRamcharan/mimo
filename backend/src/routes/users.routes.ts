import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const usersRouter = Router()

/**
 * Get all users (excluding self)
 * GET /api/users?exclude=:userId
 */
usersRouter.get('/', async (req: Request, res: Response) => {
  const exclude = req.query.exclude as string | undefined

  try {
    let query = supabaseAdmin.from('users').select('*')
    if (exclude) {
      query = query.neq('id', exclude)
    }

    const { data, error } = await query.order('name', { ascending: true })

    if (error) throw error

    return res.json({ users: data || [] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Search user by exact email
 * GET /api/users/search?email=:email&excludeId=:userId
 */
usersRouter.get('/search', async (req: Request, res: Response) => {
  const email = (req.query.email as string || '').trim().toLowerCase()
  const excludeId = req.query.excludeId as string | undefined

  if (!email) {
    return res.status(400).json({ error: 'email query parameter is required' })
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('users')
      .select('*')
      .ilike('email', email)

    if (error) throw error

    const result = (data || []).filter((u: any) => u.id !== excludeId)

    if (result.length === 0) {
      return res.status(404).json({ error: 'No user found with that email' })
    }

    return res.json({ user: result[0] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Update user profile
 * PUT /api/users/profile
 */
usersRouter.put('/profile', async (req: Request, res: Response) => {
  const { id, name, about, image, settings } = req.body

  if (!id) {
    return res.status(400).json({ error: 'User id is required' })
  }

  try {
    const updateData: Record<string, any> = {}
    if (name !== undefined) updateData.name = name
    if (about !== undefined) updateData.about = about
    if (image !== undefined) updateData.image = image

    let { data: updatedUser, error: uErr } = await supabaseAdmin
      .from('users')
      .update(updateData)
      .eq('id', id)
      .select()
      .maybeSingle()

    if (uErr) throw uErr

    // If user record wasn't found in public.users, auto-sync and upsert
    if (!updatedUser) {
      const { data: authData } = await supabaseAdmin.auth.admin.getUserById(id)
      const userEmail = authData?.user?.email || ''
      const fallbackName = name || authData?.user?.user_metadata?.full_name || userEmail.split('@')[0] || 'User'

      const { data: upsertedUser, error: upErr } = await supabaseAdmin
        .from('users')
        .upsert({
          id,
          email: userEmail,
          name: fallbackName,
          about: about || 'Hey there! I am using Mino.',
          image: image || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userEmail || id}`,
          is_online: true,
          ...updateData,
        })
        .select()
        .maybeSingle()

      if (upErr) throw upErr
      updatedUser = upsertedUser
    }

    // Update settings if provided
    if (settings) {
      await supabaseAdmin.from('user_settings').upsert({
        user_id: id,
        ...settings,
        updated_at: new Date().toISOString(),
      })
    }

    return res.json({ user: updatedUser })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Get user settings
 * GET /api/users/settings/:userId
 */
usersRouter.get('/settings/:userId', async (req: Request, res: Response) => {
  const { userId } = req.params

  try {
    const { data, error } = await supabaseAdmin
      .from('user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) throw error

    return res.json({ settings: data || null })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})
