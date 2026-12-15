'use client'

import '@fontsource-variable/schibsted-grotesk'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import styles from './Landing.module.css'
import { GuideKitMark, PublicNav } from './LandingNav'
import { HeroChatbotPreview } from './HeroChatbotPreview'
import { IntegrationPreview } from './IntegrationPreview'
import { LandingThemeProvider } from './LandingTheme'

const SUPPORTED_STACKS = [
  { name: 'Next.js', iconSrc: '/images/stacks/nextjs.png', isNextMark: true },
  { name: 'React', iconSrc: '/images/stacks/react.png', isNextMark: false },
  { name: 'Svelte', iconSrc: '/images/stacks/svelte.png', isNextMark: false },
  { name: 'Vue', iconSrc: null, isNextMark: false },
  { name: 'JavaScript', iconSrc: '/images/stacks/js.png', isNextMark: false },
] as const

const CAPABILITIES = [
  {
    title: 'VS Code authoring',
    description:
      'Tag JSX, Svelte, or Vue elements in your editor and sync workflows straight to PostgreSQL.',
  },
  {
    title: 'Self-healing DOM',
    description:
      'Fingerprints, aria roles, and AI anchors repair changed selectors for one-click approval.',
  },
  {
    title: 'Multi-locale & RAG chat',
    description:
      'Natural queries launch localized spotlight tours or fall back to RAG knowledge answers.',
  },
] as const

function VueStackMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2 4H6.4L12 13.7L17.6 4H22L12 21.2L2 4Z" fill="#41B883" />
      <path d="M6.4 4H10.1L12 7.3L13.9 4H17.6L12 13.7L6.4 4Z" fill="#35495E" />
    </svg>
  )
}

export function LandingExperience() {
  return (
    <LandingThemeProvider>
      <div className={styles.pageRoot}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[4px] focus:bg-[var(--raised)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#52a9ff]"
        >
          Skip to main content
        </a>

        {/* Original Hero Stage (Dark & Light Mode) */}
        <section className={styles.heroStage} aria-label="GuideKit overview">
          <div className={styles.heroGridOverlay} aria-hidden="true" />

          <PublicNav currentPath="/" />

          <div className="relative z-10 mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-between px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-14 lg:px-8 lg:pt-16">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
              {/* Hero Copy Column */}
              <div className="lg:col-span-6">
                <h1 className={styles.heroTitle}>
                  <span className={styles.heroTitleLead}>Talk to your website</span>
                  <span className={styles.heroTitleAccent}>in one click.</span>
                </h1>

                <p className="mt-5 max-w-[460px] text-[15.5px] leading-[1.6] text-[var(--hero-body)] sm:text-[16px]">
                  Add an AI chatbot and self-healing product tours to any web app with one script tag
                  or VS Code.
                </p>

                {/* Single Primary CTA + Quiet Text Link */}
                <div className="mt-8 flex flex-wrap items-center gap-5">
                  <Link
                    href="/signup"
                    className={`${styles.primaryCta} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hero-stage-bg)]`}
                  >
                    <span>Get started</span>
                    <ArrowRight size={15} strokeWidth={1.85} aria-hidden="true" />
                  </Link>

                  <Link
                    href="/demo/taxi-sanchalak"
                    className="inline-flex min-h-[44px] items-center rounded-[4px] px-1 text-[14px] font-medium text-[var(--hero-link)] underline-offset-4 transition-colors hover:text-[var(--hero-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52a9ff]"
                  >
                    Try live demo
                  </Link>
                </div>
              </div>

              {/* Hero GuideKit Chatbot Preview */}
              <div className="lg:col-span-6 lg:pt-4">
                <HeroChatbotPreview />
              </div>
            </div>

            {/* Bottom Stack Strip */}
            <div className="mt-10 border-t border-[var(--hero-stack-border)] pt-6 sm:mt-12">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--hero-stack-label)]">
                Works across your stack
              </p>
              <ul className="mt-3 flex flex-wrap items-center gap-x-7 gap-y-2.5">
                {SUPPORTED_STACKS.map((stack) => (
                  <li
                    key={stack.name}
                    className="inline-flex items-center gap-2 text-[14.5px] font-medium tracking-tight text-[var(--hero-stack-text)]"
                  >
                    {stack.iconSrc ? (
                      <Image
                        src={stack.iconSrc}
                        alt=""
                        width={18}
                        height={18}
                        className={`h-[18px] w-[18px] shrink-0 object-contain ${
                          stack.isNextMark
                            ? 'rounded-full ring-1 ring-[var(--hero-stack-border)]'
                            : 'rounded-[3px]'
                        }`}
                      />
                    ) : (
                      <VueStackMark />
                    )}
                    <span>{stack.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <main id="main-content">
          {/* Capabilities (v2 surface tone step, clean left-aligned columns) */}
          <section id="capabilities" className="bg-[var(--surface)] py-24">
            <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <h2 className={styles.sectionTitle}>Built for frontends that keep shipping.</h2>

              <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-12">
                {CAPABILITIES.map((item) => (
                  <article key={item.title} className="max-w-[38ch]">
                    <h3 className="text-[20px] font-semibold leading-[1.3] text-[var(--text)]">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-[16px] leading-[1.55] text-[var(--muted)]">
                      {item.description}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* Integration Snippet */}
          <section id="integrate" className="py-24">
            <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <IntegrationPreview />
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-[var(--line)] bg-[var(--surface)] py-12">
          <div className="mx-auto flex w-full max-w-[1240px] flex-col justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div className="flex items-center gap-3 text-[var(--text)]">
              <GuideKitMark />
              <p className="text-[14px] text-[var(--muted)]">
                <span className="font-semibold text-[var(--text)]">GuideKit.</span> One-click AI
                website chat and self-healing tours.
              </p>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link
                href="/docs"
                className="inline-flex min-h-[44px] items-center text-[14px] text-[var(--muted)] transition-colors duration-150 hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Docs
              </Link>
              <Link
                href="/demo/taxi-sanchalak"
                className="inline-flex min-h-[44px] items-center text-[14px] text-[var(--muted)] transition-colors duration-150 hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Live demo
              </Link>
              <Link
                href="/device"
                className="inline-flex min-h-[44px] items-center text-[14px] text-[var(--muted)] transition-colors duration-150 hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Connect VS Code
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </LandingThemeProvider>
  )
}
