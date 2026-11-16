import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const usersRouter = Router()

/**
 * List all users (excluding requester if exclude parameter provided)
 */
usersRouter.get('/', async (req: Request, res: Response) => {
  const { exclude } = req.query

  try {
    let query = supabaseAdmin.from('users').select('*')
    if (exclude && typeof exclude === 'string') {
      query = query.neq('id', exclude)
    }

    const { data, error } = await query

    if (error) throw error

    return res.json({ users: data || [] })
  } catch (err: any) {
    return res.status(500).json({ error: err.message })
  }
})

