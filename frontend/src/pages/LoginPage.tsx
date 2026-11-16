import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleDemoLogin = async (user: 'alice' | 'bob') => {
    setIsLoading(true)
    try {
      const res = await fetch(`/api/demo-login?user=${user}`)
      const data = await res.json()
      if (data.error) throw new Error(data.error)

      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: 'magiclink',
      })
      if (verifyError) throw verifyError
      toast.success(`Logged in as ${user === 'alice' ? 'Alice' : 'Bob'}!`)
    } catch (err: any) {
      toast.error(err.message, { duration: 5000 })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) {
          if (error.message.includes('Email signups are disabled')) {
            throw new Error('Email signups are disabled in your Supabase project. Use the 1-Click Demo buttons below!')
          }
          throw error
        }
        if (data.session) {
          toast.success('Account created! Logging in...')
        } else {
          toast.success('Account created! Please check your email or disable confirmation in Supabase.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          if (error.message.includes('Email logins are disabled')) {
            throw new Error('Email logins are disabled in your Supabase project. Use the 1-Click Demo buttons below!')
          }
          if (error.message.includes('Invalid login credentials')) {
            throw new Error('Invalid login credentials. Click "Sign Up" above or use 1-Click Demo login below!')
          }
          throw error
        }
        toast.success('Welcome back!')
      }
    } catch (err: any) {
      toast.error(err.message, { duration: 5000 })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-card rounded-xl shadow-xl border">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 bg-green-primary rounded-full flex items-center justify-center shadow-md">
            <svg viewBox="0 0 24 24" className="w-8 h-8 fill-white">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">WhatsApp Clone</h1>
          <p className="text-sm text-muted-foreground">Real-time messaging powered by Supabase</p>
        </div>

        {/* 1-Click Demo Login Box */}
        <div className="bg-muted/60 p-3.5 rounded-lg border space-y-2.5">
          <p className="text-xs text-center font-medium text-foreground">
            ⚡ 1-Click Instant Demo Login:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2 hover:bg-green-primary/10 hover:border-green-primary transition-all text-xs"
              onClick={() => handleDemoLogin('alice')}
              disabled={isLoading}
            >
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              Login as Alice
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2 hover:bg-green-primary/10 hover:border-green-primary transition-all text-xs"
              onClick={() => handleDemoLogin('bob')}
              disabled={isLoading}
            >
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              Login as Bob
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">Or Use Custom Credentials</span>
          </div>
        </div>

        {/* Tab switcher: Sign In vs Sign Up */}
        <div className="flex bg-muted p-1 rounded-lg">
          <button
            type="button"
            className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${
              !isSignUp ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => setIsSignUp(false)}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${
              isSignUp ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => setIsSignUp(true)}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Email</label>
            <Input
              type="email"
              placeholder="e.g. user@test.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Password</label>
            <Input
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <Button type="submit" className="w-full bg-green-primary hover:bg-green-primary/90 text-white font-medium" disabled={isLoading}>
            {isLoading ? 'Please wait...' : isSignUp ? 'Create Account (Sign Up)' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  )
}
