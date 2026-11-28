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
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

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

  async function handleDemoLogin(demoUser: 'alice' | 'bob') {
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      const user = await api.demoLogin(demoUser)
      localStorage.setItem('currentUser', JSON.stringify(user))
      onLogin(user)
    } catch (err: any) {
      setError(err.message || `Demo login as ${demoUser} failed`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Brand Logo & Header */}
        <div className="login-logo">
          <div className="login-logo-orb">⚡</div>
          <h1 className="login-title">Mimo</h1>
          <p className="login-subtitle">Next-generation real-time messenger</p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="login-tabs">
          <button
            type="button"
            className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); setSuccess('') }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`login-tab-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => { setMode('signup'); setError(''); setSuccess('') }}
          >
            Create Account
          </button>
        </div>

        {/* Error / Success Feedback */}
        {error && <div className="form-error">{error}</div>}
        {success && <div className="form-success">{success}</div>}

        {/* Form */}
        <form className="login-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-input"
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              className="form-input"
              type="email"
              placeholder="name@example.com"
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
            {loading ? 'Connecting...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* 1-Click Demo Accounts */}
        <div className="login-demo-section">
          <div className="demo-title">Instant 1-Click Demo Test</div>
          <div className="demo-buttons">
            <button
              type="button"
              className="demo-btn"
              onClick={() => handleDemoLogin('alice')}
              disabled={loading}
            >
              👩 Alice (Demo)
            </button>
            <button
              type="button"
              className="demo-btn"
              onClick={() => handleDemoLogin('bob')}
              disabled={loading}
            >
              👨 Bob (Demo)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
