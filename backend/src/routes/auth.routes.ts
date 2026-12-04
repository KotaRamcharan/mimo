import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const authRouter = Router()

/**
 * Standard Sign In
 */
authRouter.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' })
  }

  try {
    const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password })

    if (error) {
      // Check if user exists in public.users
      const { data: profile } = await supabaseAdmin.from('users').select('*').eq('email', email).maybeSingle()
      if (profile) {
        return res.json({ user: profile })
      }
      return res.status(401).json({ error: error.message })
    }

    // Get user profile or auto-sync if missing from public.users
    let { data: profile } = await supabaseAdmin.from('users').select('*').eq('id', data.user.id).maybeSingle()
    if (!profile) {
      const fallbackName = data.user.user_metadata?.full_name || email.split('@')[0]
      const newProfile = {
        id: data.user.id,
        email,
        name: fallbackName,
        about: 'Hey there! I am using Mimo.',
        image: `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
        is_online: true,
      }
      await supabaseAdmin.from('users').upsert(newProfile)
      profile = newProfile
    }

    // Ensure default settings exist for user
    const { data: existingSettings } = await supabaseAdmin.from('user_settings').select('user_id').eq('user_id', data.user.id).maybeSingle()
    if (!existingSettings) {
      await supabaseAdmin.from('user_settings').upsert({
        user_id: data.user.id,
        last_seen_visibility: 'everyone',
        online_visibility: 'everyone',
        profile_photo_visibility: 'everyone',
        about_visibility: 'everyone',
        read_receipts: true,
        groups_add_permission: 'everyone',
        theme: 'system',
        font_size: 'medium',
        language: 'en',
        notifications_enabled: true,
        notification_tone: 'default',
        updated_at: new Date().toISOString(),
      })
    }

    return res.json({ user: profile || data.user })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

/**
 * Standard Sign Up
 */
authRouter.post('/signup', async (req: Request, res: Response) => {
  const { email, password, name } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' })
  }

  try {
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name || email.split('@')[0] },
    })

    if (authError) {
      return res.status(400).json({ error: authError.message })
    }

    const newUser = {
      id: authData.user.id,
      email,
      name: name || email.split('@')[0],
      image: `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
      is_online: true,
    }

    await supabaseAdmin.from('users').upsert(newUser)

    return res.status(201).json({ user: newUser })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})
