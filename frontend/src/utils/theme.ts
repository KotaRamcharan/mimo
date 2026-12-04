export type ThemePreference = 'light' | 'dark' | 'system'

export const THEME_STORAGE_KEY = 'mino_theme'

export function getStoredTheme(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem('mimo_theme')
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw
    }
  } catch {}
  return 'light'
}

export function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    return 'light'
  }
  return pref
}

export function applyTheme(pref: ThemePreference, persistLocal = true): 'light' | 'dark' {
  const resolved = resolveTheme(pref)

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved)
    document.documentElement.style.colorScheme = resolved

    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', resolved === 'dark' ? '#0f1a16' : '#00a884')
    }
  }

  if (persistLocal) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, pref)
    } catch {}
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mino-theme-change', { detail: { theme: pref, resolved } }))
  }

  return resolved
}
