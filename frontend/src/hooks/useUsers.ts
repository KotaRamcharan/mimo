import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

export type UserProfile = {
  id: string
  name: string | null
  email: string
  image: string | null
  is_online: boolean
}

export function useUsers() {
  const { user } = useAuth()
  const [users, setUsers] = useState<UserProfile[]>([])

  useEffect(() => {
    if (!user) return
    supabase
      .from('users')
      .select('*')
      .neq('id', user.id)
      .then(({ data }) => setUsers(data || []))
  }, [user])

  return users
}

export function useCurrentUser() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data }) => setProfile(data))
  }, [user])

  return profile
}

