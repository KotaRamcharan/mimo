import { Router, Request, Response } from 'express'
import { createClerkClient, verifyToken } from '@clerk/backend'
import { supabaseAdmin, CLERK_SECRET_KEY } from '../config.js'

export const authRouter = Router()

/**
 * Sync Clerk Google Sign-In session into Supabase users & return localStorage-ready user
 * POST /api/auth/clerk-google
 */
authRouter.post('/clerk-google', async (req: Request, res: Response) => {
  if (!CLERK_SECRET_KEY) {
    return res.status(503).json({
      error: 'Clerk backend key is not configured. Set CLERK_SECRET_KEY on the server.',
    })
  }

  const authHeader = req.headers.authorization || ''
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  const token = bearerToken || (req.body?.token as string | undefined) || ''

  if (!token) {
    return res.status(401).json({ error: 'Clerk session token is required' })
  }

  try {
    const verifyResult = (await verifyToken(token, {
      secretKey: CLERK_SECRET_KEY,
    })) as { data?: { sub?: string }; errors?: Array<{ message?: string }> }

    if (verifyResult.errors?.length || !verifyResult.data?.sub) {
      return res.status(401).json({ error: 'Invalid or expired Clerk session token' })
    }

    const clerkClient = createClerkClient({ secretKey: CLERK_SECRET_KEY })
    const clerkUser = await clerkClient.users.getUser(verifyResult.data.sub)

    const primaryEmailObj =
      clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ||
      clerkUser.emailAddresses[0]
    const email = (primaryEmailObj?.emailAddress || '').trim().toLowerCase()

    if (!email) {
      return res.status(400).json({ error: 'Google account has no verified email address' })
    }

    const displayName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      email.split('@')[0]
    const avatarUrl =
      clerkUser.imageUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`

    // 1. Check if user already exists in public.users by email (preserves existing UUID & chats)
    let { data: profile } = await supabaseAdmin
      .from('users')
      .select('*')
      .ilike('email', email)
      .maybeSingle()

    if (!profile) {
      // 2. Find or create user in Supabase auth.users so UUID FK constraints are satisfied
      let supabaseUserId: string | null = null

      const { data: createdAuth, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          full_name: displayName,
          avatar_url: avatarUrl,
          clerk_id: clerkUser.id,
        },
      })

      if (createdAuth?.user?.id) {
        supabaseUserId = createdAuth.user.id
      } else {
        // User may already exist in auth.users without a public.users row
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
        const existingAuth = listData?.users?.find(
          (u) => (u.email || '').toLowerCase() === email
        )
        if (existingAuth) {
          supabaseUserId = existingAuth.id
        } else if (createErr) {
          throw createErr
        }
      }

      if (!supabaseUserId) {
        throw new Error('Could not resolve Supabase user ID for Google account')
      }

      const newProfile = {
        id: supabaseUserId,
        email,
        name: displayName,
        about: 'Hey there! I am using Mino.',
        image: avatarUrl,
        is_online: true,
      }
      const { error: upsertErr } = await supabaseAdmin.from('users').upsert(newProfile)
      if (upsertErr) throw upsertErr
      profile = newProfile
    } else {
      // Update online state and fill avatar if still using dicebear placeholder
      const patch: Record<string, any> = {
        is_online: true,
        last_seen: new Date().toISOString(),
      }
      if (
        clerkUser.imageUrl &&
        (!profile.image || profile.image.includes('api.dicebear.com'))
      ) {
        patch.image = clerkUser.imageUrl
      }
      const { data: updated } = await supabaseAdmin
        .from('users')
        .update(patch)
        .eq('id', profile.id)
        .select()
        .maybeSingle()
      if (updated) profile = updated
    }

    // Ensure default settings row exists
    const { data: existingSettings } = await supabaseAdmin
      .from('user_settings')
      .select('user_id')
      .eq('user_id', profile.id)
      .maybeSingle()

    if (!existingSettings) {
      await supabaseAdmin.from('user_settings').upsert({
        user_id: profile.id,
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

    return res.json({ user: profile })
  } catch (err: any) {
    console.error('Clerk Google sync error:', err)
    return res.status(500).json({ error: err.message || 'Google authentication failed' })
  }
})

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
        about: 'Hey there! I am using Mino.',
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
