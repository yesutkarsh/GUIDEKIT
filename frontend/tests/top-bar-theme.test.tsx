import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LandingThemeProvider } from '@/components/landing/LandingTheme'
import { TopBar } from '@/components/layout/TopBar'

const mocks = vi.hoisted(() => ({
  pathname: '/dashboard',
  push: vi.fn(),
  replace: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}))

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    developer: { display_name: 'Marco Polo', email: 'marco@example.com' },
    logout: mocks.logout,
  }),
}))

vi.mock('@/components/layout/Sidebar', () => ({
  Sidebar: () => <div>Sidebar</div>,
}))

describe('TopBar theme switcher visibility', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the theme switcher on /dashboard and switches theme', () => {
    mocks.pathname = '/dashboard'
    render(
      <LandingThemeProvider>
        <TopBar />
      </LandingThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('theme')).toBe('dark')
  })

  it('shows the theme switcher on project routes and switches theme', () => {
    mocks.pathname = '/dashboard/projects/911ac55f-877a-435f-bf1e-d7a39d84cfb5'
    render(
      <LandingThemeProvider>
        <TopBar />
      </LandingThemeProvider>,
    )

    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    fireEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('theme')).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('theme')).toBe('light')
  })
})
