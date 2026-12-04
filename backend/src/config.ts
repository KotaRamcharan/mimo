import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'

// Try loading .env from current directory, backend directory, and module parent directory
dotenv.config()
try {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  dotenv.config({ path: path.resolve(__dirname, '../.env') })
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') })
} catch {}

export const PORT = process.env.PORT || 5000
export const SUPABASE_URL = process.env.SUPABASE_URL || ''
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || ''
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
export const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || ''
export const ZEGOCLOUD_APP_ID = Number(process.env.ZEGOCLOUD_APP_ID || 0)
export const ZEGOCLOUD_SERVER_SECRET = (process.env.ZEGOCLOUD_SERVER_SECRET || '').trim()
export const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173'

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('⚠️ Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set in environment variables.')
}

// Admin client bypasses RLS policies cleanly with service role key
export const supabaseAdmin = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY || 'placeholder_service_role_key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

// Standard public client
export const supabasePublic = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder_anon_key'
)

