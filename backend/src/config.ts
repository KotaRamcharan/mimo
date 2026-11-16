import dotenv from 'dotenv'
import { createClient } from '@supabase/supabase-js'

dotenv.config()

export const PORT = process.env.PORT || 5000
export const SUPABASE_URL = process.env.SUPABASE_URL || 'https://xjsinnaheuffqrhmlmwk.supabase.co'
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_O-Ys0cXfrznDYFsYuUAf6Q_sJsbSt9b'
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'sb_secret_RFuO6tlzqPfpyuyXgfKEXw_FgSIq0Re'
export const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173'

// Admin client bypasses RLS policies cleanly
export const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

// Standard public client
export const supabasePublic = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

