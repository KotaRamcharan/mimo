import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../config.js'

export const authRouter = Router()

const handleDemoLogin = async (req: Request, res: Response) => {
  const user = req.query.user === 'bob' ? 'bob' : 'alice'
  const email = user === 'bob' ? 'bob@test.com' : 'alice@test.com'

  try {
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    })

    if (error) {
      return res.status(400).json({ error: error.message })
    }

    return res.json({
      token_hash: data.properties?.hashed_token,
      email,
      user: data.user,
    })
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Internal server error' })
  }
}

authRouter.get('/demo-login', handleDemoLogin)
authRouter.get('/', handleDemoLogin)
