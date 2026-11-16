import { useState } from 'react'
import { api } from '../services/api'
import { User } from '../types'

interface Props {
  onLogin: (user: User) => void
}

export default function LoginPage({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState<'alice' | 'bob' | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleDemoLogin(user: 'alice' | 'bob') {
    setDemoLoading(user)
    setError('')
    try {
      const loggedIn = await api.demoLogin(user)
      localStorage.setItem('currentUser', JSON.stringify(loggedIn))
      onLogin(loggedIn)
    } catch (err: any) {
      setError(err.message || 'Demo login failed')
    } finally {
      setDemoLoading(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!email || !password) {
      setError('Please fill in all fields.')
      return
    }

    setLoading(true)
    try {
      let user: User
      if (mode === 'login') {
        user = await api.login(email, password)
      } else {
        user = await api.signup(email, password, name || undefined)
        setSuccess('Account created! You are now logged in.')
      }
      localStorage.setItem('currentUser', JSON.stringify(user))
      onLogin(user)
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <span className="login-logo-icon">💬</span>
        </div>
        <h1 className="login-title">WhatsApp Clone</h1>
        <p className="login-subtitle">Connect and chat with anyone</p>

        {/* Demo login */}
        <div className="demo-section">
          <div className="demo-label">Quick Demo Access</div>
          <div className="demo-buttons">
            <button
              className="demo-btn"
              onClick={() => handleDemoLogin('alice')}
              disabled={!!demoLoading || loading}
            >
              {demoLoading === 'alice' ? '...' : '👩 Login as Alice'}
            </button>
            <button
              className="demo-btn"
              onClick={() => handleDemoLogin('bob')}
              disabled={!!demoLoading || loading}
            >
              {demoLoading === 'bob' ? '...' : '👨 Login as Bob'}
            </button>
          </div>
        </div>

        {/* Divider */}
        <div className="login-divider">
          <div className="login-divider-line" />
          <span className="login-divider-text">or {mode === 'login' ? 'sign in' : 'sign up'} with email</span>
          <div className="login-divider-line" />
        </div>

        {/* Error / Success */}
        {error && <div className="form-error" style={{ marginBottom: 14 }}>{error}</div>}
        {success && <div className="form-success" style={{ marginBottom: 14 }}>{success}</div>}

        {/* Form */}
        <form className="login-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group">
              <label className="form-label">Name</label>
              <input
                className="form-input"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Toggle mode */}
        <div className="login-toggle">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button className="login-toggle-btn" onClick={() => { setMode('signup'); setError(''); setSuccess('') }}>
                Sign Up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button className="login-toggle-btn" onClick={() => { setMode('login'); setError(''); setSuccess('') }}>
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
