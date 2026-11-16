import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const usersRouter = Router()

/**
 * Get all users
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
