import { useState, useEffect } from 'react'
import { X, LogOut, Sun, Moon, Monitor } from 'lucide-react'
import { api } from '../services/api'
import { User } from '../types'
import { applyTheme, getStoredTheme, resolveTheme, THEME_STORAGE_KEY, ThemePreference } from '../utils/theme'

interface Props {
  currentUser: User
  onClose: () => void
  onUserUpdated: (user: User) => void
  onLogout?: () => void
}

export default function ProfileModal({ currentUser, onClose, onUserUpdated, onLogout }: Props) {
  const [name, setName] = useState(currentUser.name || '')
  const [about, setAbout] = useState(currentUser.about || 'Hey there! I am using Mino.')
  const [imageUrl, setImageUrl] = useState(currentUser.image || '')
  const [theme, setTheme] = useState<ThemePreference>(getStoredTheme)
  const [readReceipts, setReadReceipts] = useState(true)
  const [lastSeenVisibility, setLastSeenVisibility] = useState('everyone')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const isDarkActive = resolveTheme(theme) === 'dark'

  useEffect(() => {
    api.getSettings(currentUser.id)
      .then((settings) => {
        if (settings) {
          if (settings.read_receipts !== undefined) setReadReceipts(settings.read_receipts)
          if (settings.last_seen_visibility) setLastSeenVisibility(settings.last_seen_visibility)
          if (settings.theme === 'dark' || settings.theme === 'light') {
            setTheme(settings.theme)
            applyTheme(settings.theme)
          } else if (settings.theme === 'system' && localStorage.getItem(THEME_STORAGE_KEY) === 'system') {
            setTheme('system')
            applyTheme('system')
          }
        }
      })
      .catch(() => {})
  }, [currentUser.id])

  function handleThemeChange(nextTheme: ThemePreference) {
    setTheme(nextTheme)
    applyTheme(nextTheme)
    api.updateProfile({
      id: currentUser.id,
      settings: { theme: nextTheme },
    }).catch(() => {})
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    setError('')

    try {
      const updated = await api.updateProfile({
        id: currentUser.id,
        name: name.trim() || currentUser.name,
        about: about.trim(),
        image: imageUrl.trim() || undefined,
        settings: {
          read_receipts: readReceipts,
          last_seen_visibility: lastSeenVisibility,
          theme,
        },
      })

      localStorage.setItem('currentUser', JSON.stringify(updated))
      onUserUpdated(updated)
      setMessage('Profile updated successfully!')
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (err: any) {
      setError(err.message || 'Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-box profile-modal-box">
        <div className="modal-header">
          <span className="modal-title">Settings & Profile</span>
          <button className="modal-close-btn" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </div>

        <form className="profile-modal-form" onSubmit={handleSave}>
          <div className="profile-avatar-preview-section">
            <img
              className="profile-modal-avatar"
              src={imageUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name || currentUser.name}`}
              alt={name}
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  `https://api.dicebear.com/7.x/initials/svg?seed=${name || currentUser.name}`
              }}
            />
            <div className="profile-avatar-presets">
              <span className="avatar-preset-label">Choose avatar style:</span>
              <div className="preset-buttons">
                {['Felix', 'Aneka', 'Zoe', 'Milo', 'Luna'].map((seed) => (
                  <button
                    key={seed}
                    type="button"
                    className="preset-btn"
                    onClick={() => setImageUrl(`https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`)}
                  >
                    {seed}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <div className="modal-error">{error}</div>}
          {message && <div className="form-success">{message}</div>}

          <div className="profile-input-group">
            <label className="profile-label">Your Name</label>
            <input
              className="profile-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your display name"
              required
            />
          </div>

          <div className="profile-input-group">
            <label className="profile-label">About</label>
            <input
              className="profile-input"
              type="text"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Hey there! I am using Mino."
            />
          </div>

          {/* Appearance / Dark Mode Section */}
          <div className="profile-privacy-section">
            <h4 className="privacy-heading">Appearance</h4>

            <div className="privacy-option">
              <div>
                <div className="privacy-option-title">Dark Mode</div>
                <div className="privacy-option-desc">Switch between light and dark theme</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDarkActive}
                aria-label="Toggle dark mode"
                className={`theme-switch ${isDarkActive ? 'checked' : ''}`}
                onClick={() => handleThemeChange(isDarkActive ? 'light' : 'dark')}
              >
                <span className="theme-switch-thumb" />
              </button>
            </div>

            <div className="theme-segmented" role="radiogroup" aria-label="Theme preference">
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'light'}
                className={`theme-segment-btn ${theme === 'light' ? 'active' : ''}`}
                onClick={() => handleThemeChange('light')}
              >
                <Sun size={14} aria-hidden="true" /> Light
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'dark'}
                className={`theme-segment-btn ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => handleThemeChange('dark')}
              >
                <Moon size={14} aria-hidden="true" /> Dark
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'system'}
                className={`theme-segment-btn ${theme === 'system' ? 'active' : ''}`}
                onClick={() => handleThemeChange('system')}
              >
                <Monitor size={14} aria-hidden="true" /> System
              </button>
            </div>
          </div>

          {/* Privacy Section */}
          <div className="profile-privacy-section">
            <h4 className="privacy-heading">Privacy settings</h4>

            <div className="privacy-option">
              <div>
                <div className="privacy-option-title">Read Receipts (Blue ticks)</div>
                <div className="privacy-option-desc">Show others when you have read their messages</div>
              </div>
              <input
                type="checkbox"
                className="privacy-toggle"
                checked={readReceipts}
                onChange={(e) => setReadReceipts(e.target.checked)}
              />
            </div>

            <div className="privacy-option">
              <div>
                <div className="privacy-option-title">Who can see my Last Seen</div>
                <div className="privacy-option-desc">Control your activity status visibility</div>
              </div>
              <select
                className="privacy-select"
                value={lastSeenVisibility}
                onChange={(e) => setLastSeenVisibility(e.target.value)}
              >
                <option value="everyone">Everyone</option>
                <option value="contacts">My Contacts</option>
                <option value="nobody">Nobody</option>
              </select>
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>

          {onLogout && (
            <button
              type="button"
              className="btn-logout-settings"
              onClick={() => {
                onClose()
                onLogout()
              }}
            >
              <LogOut size={16} aria-hidden="true" /> Log out
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
