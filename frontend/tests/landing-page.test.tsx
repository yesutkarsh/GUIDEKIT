import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import LandingPage from '@/app/page'

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt = '', ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} {...props} />
  ),
}))

describe('LandingPage', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    })
  })

  it('renders the hero headline, single primary CTA, chatbot preview, and capabilities', () => {
    render(<LandingPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: /Talk to your website\s*in one click\./i })
    ).toBeDefined()

    expect(screen.getByRole('link', { name: 'Get started' })).toBeDefined()
    expect(screen.getAllByRole('link', { name: 'Try live demo' })).toHaveLength(1)

    expect(
      screen.getByRole('region', {
        name: 'GuideKit AI chatbot widget preview',
      })
    ).toBeDefined()

    expect(screen.getByText('Guiding you now')).toBeDefined()
    expect(screen.getByText('book-taxi-manual-flow')).toBeDefined()
    expect(screen.getAllByText('Message GuideKit...').length).toBeGreaterThanOrEqual(1)

    fireEvent.click(screen.getByRole('tab', { name: 'SaaS billing' }))
    expect(screen.getByRole('tab', { name: 'SaaS billing' }).getAttribute('aria-selected')).toBe('true')

    expect(screen.getByText('VS Code authoring')).toBeDefined()
    expect(screen.getByText('Self-healing DOM')).toBeDefined()
    expect(screen.getByText('Multi-locale & RAG chat')).toBeDefined()
  })

  it('switches framework integration snippets with click and keyboard arrows and copies code', async () => {
    render(<LandingPage />)

    const scriptTab = screen.getByRole('tab', { name: 'Script' })
    const nextTab = screen.getByRole('tab', { name: 'Next.js' })
    expect(scriptTab.getAttribute('aria-selected')).toBe('true')

    const initialEditorHeight = (screen.getByRole('tabpanel').firstElementChild as HTMLElement).style.height
    expect(initialEditorHeight).toBe('372px')

    fireEvent.keyDown(scriptTab, { key: 'ArrowRight' })
    expect(nextTab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('app/GuideKitLoader.tsx')).toBeDefined()
    expect((screen.getByRole('tabpanel').firstElementChild as HTMLElement).style.height).toBe('372px')

    fireEvent.click(screen.getByRole('tab', { name: 'Vue' }))
    expect(screen.getByText('src/main.ts')).toBeDefined()
    expect((screen.getByRole('tabpanel').firstElementChild as HTMLElement).style.height).toBe('372px')

    fireEvent.click(screen.getByRole('button', { name: 'Copy integration snippet' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1)
  })

  it('toggles the mobile navigation menu cleanly', () => {
    render(<LandingPage />)

    const toggle = screen.getByRole('button', { name: 'Open navigation menu' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeDefined()
  })

  it('switches between light, dark, and system themes from the navbar', () => {
    window.localStorage.removeItem('theme')
    delete document.documentElement.dataset.theme

    render(<LandingPage />)

    const lightBtn = screen.getByRole('button', { name: 'Light theme' })
    const darkBtn = screen.getByRole('button', { name: 'Dark theme' })
    const systemBtn = screen.getByRole('button', { name: 'System theme' })

    expect(systemBtn.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(darkBtn)
    expect(darkBtn.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('theme')).toBe('dark')

    fireEvent.click(lightBtn)
    expect(lightBtn.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('theme')).toBe('light')

    fireEvent.click(systemBtn)
    expect(systemBtn.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(window.localStorage.getItem('theme')).toBeNull()
  })
})
