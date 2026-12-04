import { useState, useEffect } from 'react'
import { ArrowRight, CheckCheck, MessageCircle, Sparkles, Eye, EyeOff } from 'lucide-react'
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
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    document.title = mode === 'login'
      ? 'Mino — Sign In | Fast, Secure Real-Time Messaging'
      : 'Mino — Create Account | Fast, Secure Real-Time Messaging'
  }, [mode])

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
      onLogin(user)
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <section className="welcome-panel">
        <div className="mino-wordmark"><MessageCircle size={32} aria-hidden="true" />mino</div>
        <div className="welcome-story">
          <span className="welcome-eyebrow">A LITTLE CLOSER, WHEREVER YOU ARE</span>
          <h1>Less distance.<br />More <em>connection.</em></h1>
          <p>For the everyday hellos, the big ideas, and everything in between. Make room for your people.</p>
          <div className="conversation-preview" aria-label="Illustrative conversation">
            <div className="preview-header"><span className="preview-avatar">JL</span><div><strong>Jamie Lee</strong><small>Online now</small></div><Sparkles size={22} aria-hidden="true" /></div>
            <div className="preview-date">Today, 10:42 AM</div>
            <div className="preview-bubble">Hey! Coffee and a big catch-up this weekend?</div>
            <div className="preview-bubble outgoing">You read my mind. Same place?<CheckCheck size={16} aria-label="Read" /></div>
            <div className="preview-bubble">Always. See you there!</div>
            <div className="preview-composer"><span>Good conversations start here</span><ArrowRight size={18} aria-hidden="true" /></div>
          </div>
        </div>
        <p className="welcome-footer">Made for real conversations. Made for you.</p>
      </section>
      <section className="auth-panel">
      <div className="auth-topline">New connections. Same you.</div>
      <div className="login-card">
        {/* Brand Logo & Header */}
        <div className="login-logo">
          <div className="login-logo-orb"><MessageCircle size={25} aria-hidden="true" /></div>
          <p className="auth-eyebrow">YOUR PEOPLE ARE HERE</p>
          <h2 className="login-title">{mode === 'login' ? 'Welcome back.' : 'A fresh hello.'}</h2>
          <p className="login-subtitle">{mode === 'login' ? 'Pick up right where the conversation left off.' : 'Create your account and start a conversation.'}</p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="login-tabs" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); setSuccess('') }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`login-tab-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => { setMode('signup'); setError(''); setSuccess('') }}
          >
            Create Account
          </button>
        </div>

        {/* Error / Success Feedback */}
        {error && <div role="alert" className="form-error">{error}</div>}
        {success && <div className="form-success">{success}</div>}

        {/* Form */}
        <form className="login-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group">
              <label className="form-label" htmlFor="full-name">Full name</label>
              <input
                id="full-name"
                className="form-input"
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="email">Email address</label>
            <input
              id="email"
              className="form-input"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <div className="password-wrap">
            <input
              id="password"
              className="form-input"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
            <button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Connecting…' : mode === 'login' ? 'Let’s catch up' : 'Create your account'}<ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>

        {/* Security & Privacy Footer */}
        <div className="login-security-badge">
          Your space to connect.
        </div>
      </div>
      <footer className="auth-footer">© {new Date().getFullYear()} Mino. A place for your people.</footer>
      </section>
    </div>
  )
}
