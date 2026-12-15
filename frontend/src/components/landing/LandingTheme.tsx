'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

interface LandingThemeContextValue {
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  setTheme: (next: ThemePreference) => void
}

const LandingThemeContext = createContext<LandingThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => {},
})

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function LandingThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>('system')
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light')

  useEffect(() => {
    setSystemTheme(getSystemTheme())
    try {
      const saved = window.localStorage.getItem('theme')
      if (saved === 'light' || saved === 'dark') {
        setThemeState(saved)
        document.documentElement.dataset.theme = saved
      } else {
        setThemeState('system')
        delete document.documentElement.dataset.theme
      }
    } catch {
      setThemeState('system')
    }

    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => setSystemTheme(media.matches ? 'dark' : 'light')
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next)
    try {
      if (next === 'system') {
        window.localStorage.removeItem('theme')
        delete document.documentElement.dataset.theme
      } else {
        window.localStorage.setItem('theme', next)
        document.documentElement.dataset.theme = next
      }
    } catch {
      if (next === 'system') {
        delete document.documentElement.dataset.theme
      } else {
        document.documentElement.dataset.theme = next
      }
    }
  }, [])

  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme

  return (
    <LandingThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </LandingThemeContext.Provider>
  )
}

export function useLandingTheme() {
  return useContext(LandingThemeContext)
}

const THEME_OPTIONS: {
  id: ThemePreference
  label: string
  icon: typeof Sun
}[] = [
  { id: 'light', label: 'Light theme', icon: Sun },
  { id: 'dark', label: 'Dark theme', icon: Moon },
  { id: 'system', label: 'System theme', icon: Monitor },
]

export function LandingThemeSwitch() {
  const { theme, setTheme } = useLandingTheme()

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex min-h-[44px] items-center rounded-[4px] border border-[var(--nav-btn-border,var(--line))] bg-[var(--theme-pill-bg,var(--surface))] p-0.5"
    >
      {THEME_OPTIONS.map((option) => {
        const Icon = option.icon
        const isActive = theme === option.id
        return (
          <button
            key={option.id}
            type="button"
            aria-label={option.label}
            aria-pressed={isActive}
            title={option.label}
            onClick={() => setTheme(option.id)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-[3px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,#2649c4)] ${
              isActive
                ? 'bg-[var(--theme-pill-active,var(--raised))] text-[var(--nav-link-hover,var(--text))]'
                : 'text-[var(--nav-link,var(--muted))] hover:text-[var(--nav-link-hover,var(--text))]'
            }`}
          >
            <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}

export function MinimalThemeToggle() {
  const { resolvedTheme, setTheme } = useLandingTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--nav-link,var(--muted))] transition-colors duration-150 hover:bg-[var(--theme-pill-bg,var(--surface))] hover:text-[var(--nav-link-hover,var(--text))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,#2649c4)]"
    >
      {isDark ? (
        <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  )
}
