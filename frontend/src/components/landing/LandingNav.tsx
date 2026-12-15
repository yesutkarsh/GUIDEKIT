'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Menu, X } from 'lucide-react'
import { LandingThemeSwitch } from './LandingTheme'

const NAV_ITEMS = [
  { label: 'Platform', href: '/#capabilities', hasChevron: true },
  { label: 'Integrate', href: '/#integrate', hasChevron: true },
  { label: 'Docs', href: '/docs', hasChevron: false },
  { label: 'Live demo', href: '/demo/taxi-sanchalak', hasChevron: false },
] as const

export function GuideKitMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-current"
    >
      <path
        d="M12 2.5L20.5 7.4V16.6L12 21.5L3.5 16.6V7.4L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.5L16.2 9.95V14.85L12 17.3L7.8 14.85V9.95L12 7.5Z"
        fill="currentColor"
      />
    </svg>
  )
}

export function PublicNav({ currentPath = '/' }: { currentPath?: '/' | '/docs' }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[var(--nav-border)] bg-[var(--nav-bg)] backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1240px] items-stretch justify-between px-4 sm:px-6 lg:px-8">
        {/* Left cell: Brand mark */}
        <div className="flex items-center py-2.5 lg:w-[220px] lg:border-r lg:border-[var(--nav-divider)] lg:pr-6">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded text-[16px] font-medium tracking-[-0.02em] text-[var(--nav-link-hover)] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff]"
          >
            <GuideKitMark />
            <span>GuideKit</span>
          </Link>
        </div>

        {/* Center cell: Navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center justify-center gap-1 lg:flex lg:flex-1 lg:px-6"
        >
          {NAV_ITEMS.map((item) => {
            const isCurrent = item.href === currentPath
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded px-4 text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff] ${
                  isCurrent
                    ? 'font-medium text-[var(--nav-link-hover)]'
                    : 'font-normal text-[var(--nav-link)] hover:text-[var(--nav-link-hover)]'
                }`}
              >
                <span>{item.label}</span>
                {item.hasChevron ? (
                  <ChevronDown
                    size={13}
                    strokeWidth={1.75}
                    className="text-[var(--nav-chevron)]"
                    aria-hidden="true"
                  />
                ) : null}
              </Link>
            )
          })}
        </nav>

        {/* Right cell: Theme toggle + Sign in + Mobile menu */}
        <div className="flex items-center justify-end gap-2.5 py-2.5 lg:border-l lg:border-[var(--nav-divider)] lg:pl-6">
          <LandingThemeSwitch />

          <Link
            href="/login"
            className="hidden min-h-[44px] items-center justify-center rounded-[4px] border border-[var(--nav-btn-border)] bg-[var(--nav-btn-bg)] px-4 text-[13px] font-medium text-[var(--nav-link-hover)] transition-colors hover:bg-[var(--nav-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff] lg:inline-flex"
          >
            Sign in
          </Link>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="landing-mobile-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-[var(--nav-btn-border)] bg-[var(--nav-btn-bg)] text-[var(--nav-link-hover)] transition-colors hover:bg-[var(--nav-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff] lg:hidden"
          >
            {mobileOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div
          id="landing-mobile-menu"
          className="border-t border-[var(--nav-border)] bg-[var(--nav-drawer-bg)] px-4 pb-5 pt-3 sm:px-6 lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isCurrent = item.href === currentPath
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center justify-between rounded px-2 text-[15px] transition-colors hover:bg-[var(--nav-btn-bg)] hover:text-[var(--nav-link-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff] ${
                    isCurrent ? 'font-medium text-[var(--nav-link-hover)]' : 'text-[var(--nav-link)]'
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
          <div className="mt-4 border-t border-[var(--nav-divider)] pt-4">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[4px] border border-[var(--nav-btn-border)] bg-[var(--nav-btn-bg)] px-4 text-sm font-medium text-[var(--nav-link-hover)] transition-colors hover:bg-[var(--nav-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff]"
            >
              Sign in
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  )
}

export { PublicNav as LandingNav }
