import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          name: string | null
          email: string
          image: string | null
          is_online: boolean
          created_at: string
        }
        Insert: {
          id: string
          name?: string | null
          email: string
          image?: string | null
          is_online?: boolean
        }
        Update: {
          name?: string | null
          image?: string | null
          is_online?: boolean
        }
      }
      conversations: {
        Row: {
          id: string
          is_group: boolean
          group_name: string | null
          group_image: string | null
          admin_id: string | null
          created_at: string
        }
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          user_id: string
        }
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string | null
          sender_name: string | null
          content: string
          message_type: 'text' | 'image' | 'video'
          created_at: string
        }
      }
    }
  }
}

