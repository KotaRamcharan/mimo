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
      .ilike('email', email)   // case-insensitive match

    if (error) throw error

    // Filter out the searching user themselves
    const result = (data || []).filter((u: any) => u.id !== excludeId)

    if (result.length === 0) {
      return res.status(404).json({ error: 'No user found with that email' })
    }

    return res.json({ user: result[0] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})
