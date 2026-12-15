'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { ArrowUp, ChevronDown, Move } from 'lucide-react'

interface ChatbotScenario {
  id: string
  tabLabel: string
  mascotSrc: string
  mascotName: string
  locale: string
  statusText: string
  bannerEyebrow: string
  flowSlug: string
  stopLabel: string
  userQuestion: string
  botReply: React.ReactNode
}

const CHATBOT_SCENARIOS: ChatbotScenario[] = [
  {
    id: 'booking',
    tabLabel: 'Booking tour',
    mascotSrc: '/images/mascots/fox.webp',
    mascotName: 'Fox mascot',
    locale: 'EN',
    statusText: 'Guiding you now',
    bannerEyebrow: 'Tour in progress',
    flowSlug: 'book-taxi-manual-flow',
    stopLabel: 'Stop tour',
    userQuestion: 'How do I book an airport pickup?',
    botReply: (
      <>
        Step 1 requires visiting <strong className="font-semibold">/book</strong>. Please
        navigate there to continue the tour.
      </>
    ),
  },
  {
    id: 'billing',
    tabLabel: 'SaaS billing',
    mascotSrc: '/images/mascots/robot.webp',
    mascotName: 'Robot mascot',
    locale: 'EN',
    statusText: 'Live DOM target',
    bannerEyebrow: 'Tour in progress',
    flowSlug: 'update-billing-tax-id',
    stopLabel: 'Stop tour',
    userQuestion: 'Where can I add our company VAT ID?',
    botReply: (
      <>
        Opened <strong className="font-semibold">Billing → Tax info</strong>. Click the highlighted
        input to save your VAT number.
      </>
    ),
  },
  {
    id: 'multilingual',
    tabLabel: 'Multilingual',
    mascotSrc: '/images/mascots/cat.webp',
    mascotName: 'Cat mascot',
    locale: 'ES',
    statusText: 'Te guía ahora',
    bannerEyebrow: 'Tour activo',
    flowSlug: 'checkout-promo-code',
    stopLabel: 'Detener',
    userQuestion: '¿Dónde aplico mi código de descuento?',
    botReply: (
      <>
        Haz clic en <strong className="font-semibold">¿Tienes un cupón?</strong> sobre el total en{' '}
        <strong className="font-semibold">/checkout</strong>.
      </>
    ),
  },
  {
    id: 'docs',
    tabLabel: 'RAG & Docs',
    mascotSrc: '/images/mascots/panda.webp',
    mascotName: 'Panda mascot',
    locale: 'EN',
    statusText: 'Answered via docs',
    bannerEyebrow: 'Tour ready',
    flowSlug: 'nextjs-app-router-setup',
    stopLabel: 'Reset',
    userQuestion: 'Can I start tours from a custom button?',
    botReply: (
      <>
        Yes — call <strong className="font-mono text-[11.5px]">GuideKit.startTour()</strong> after
        mount or ask directly here.
      </>
    ),
  },
]

export function HeroChatbotPreview() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (isPaused) return
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % CHATBOT_SCENARIOS.length)
    }, 4500)

    return () => window.clearInterval(timer)
  }, [isPaused])

  const advanceDeck = () => {
    setActiveIndex((current) => (current + 1) % CHATBOT_SCENARIOS.length)
  }

  return (
    <div
      className="relative mx-auto flex w-full max-w-[540px] flex-col items-center justify-center pt-10 pb-1 select-none lg:pt-12"
      role="region"
      aria-label="GuideKit AI chatbot widget preview"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Ambient cobalt halo tuned to theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 bottom-8 top-6 rounded-full blur-3xl"
        style={{ background: 'var(--widget-halo)' }}
      />

      {/* Subtle radiating hairline geometry */}
      <svg
        viewBox="0 0 540 480"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <g stroke="var(--widget-rail)" strokeWidth="1" fill="none">
          <line x1="28" y1="106" x2="512" y2="408" />
          <line x1="44" y1="412" x2="496" y2="104" />
          <line x1="16" y1="256" x2="524" y2="256" />
          <line x1="270" y1="32" x2="270" y2="476" />
          <circle cx="270" cy="256" r="176" strokeDasharray="3 5" />
        </g>
      </svg>

      {/* Stacked Card Deck */}
      <div className="relative z-10 h-[378px] w-full max-w-[388px]">
        {CHATBOT_SCENARIOS.map((scenario, index) => {
          const stackPos =
            (index - activeIndex + CHATBOT_SCENARIOS.length) % CHATBOT_SCENARIOS.length
          const isFront = stackPos === 0

          const cardTransform =
            stackPos === 0
              ? 'translate3d(0px, 0px, 0) scale(1)'
              : stackPos === 1
                ? 'translate3d(0px, -16px, 0) scale(0.955)'
                : stackPos === 2
                  ? 'translate3d(0px, -30px, 0) scale(0.91)'
                  : 'translate3d(0px, -38px, 0) scale(0.87)'

          const cardBg =
            stackPos === 0
              ? 'var(--widget-bg)'
              : stackPos === 1
                ? 'var(--widget-bg-2)'
                : 'var(--widget-bg-3)'

          const cardBorder =
            stackPos === 0
              ? 'var(--widget-border)'
              : stackPos === 1
                ? 'var(--widget-border-2)'
                : 'var(--widget-border-3)'

          return (
            <div
              key={scenario.id}
              aria-hidden={!isFront}
              onClick={!isFront ? advanceDeck : undefined}
              style={{
                transform: cardTransform,
                backgroundColor: cardBg,
                borderColor: cardBorder,
                boxShadow: isFront ? 'var(--widget-shadow)' : 'none',
                zIndex: 30 - stackPos * 10,
                opacity: stackPos === 0 ? 1 : stackPos === 1 ? 0.94 : stackPos === 2 ? 0.78 : 0,
              }}
              className={`absolute inset-x-0 top-0 flex h-[366px] flex-col overflow-hidden rounded-[20px] border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isFront ? 'pointer-events-auto' : 'pointer-events-auto cursor-pointer'
              }`}
            >
              {/* Drag notch */}
              <div className="flex justify-center pt-2">
                <span
                  className="h-[3px] w-8 rounded-full"
                  style={{ backgroundColor: 'var(--widget-notch)' }}
                />
              </div>

              {/* Header */}
              <div
                className="flex items-center justify-between gap-3 border-b px-4 pb-3 pt-2"
                style={{ borderColor: 'var(--widget-divider)' }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1"
                    style={{ borderColor: 'var(--widget-border)' }}
                  >
                    <Image
                      src={scenario.mascotSrc}
                      alt={isFront ? scenario.mascotName : ''}
                      width={36}
                      height={36}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="truncate text-[13.5px] font-semibold leading-tight"
                      style={{ color: 'var(--widget-title)' }}
                    >
                      GuideKit
                    </div>
                    <div
                      className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-tight"
                      style={{ color: 'var(--widget-muted)' }}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22c55e]" />
                      <span>{scenario.statusText}</span>
                    </div>
                  </div>
                </div>

                <div
                  className="flex shrink-0 items-center gap-3"
                  style={{ color: 'var(--widget-muted)' }}
                >
                  <span className="text-[11px] font-medium tracking-wide">{scenario.locale}</span>
                  <Move size={14} strokeWidth={1.75} aria-hidden="true" />
                  <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
                </div>
              </div>

              {/* Active Tour Card */}
              <div className="px-3.5 pt-3">
                <div
                  className="flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--widget-tour-bg)',
                    borderColor: 'var(--widget-tour-border)',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[9.5px] font-semibold uppercase tracking-[0.06em]"
                      style={{ color: 'var(--widget-tour-label)' }}
                    >
                      {scenario.bannerEyebrow}
                    </div>
                    <div
                      className="mt-0.5 truncate text-[12.5px] font-medium"
                      style={{ color: 'var(--widget-title)' }}
                    >
                      {scenario.flowSlug}
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium"
                    style={{ color: 'var(--widget-tour-stop)' }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-[2px] border"
                      style={{ borderColor: 'var(--widget-tour-stop)' }}
                    />
                    <span>{scenario.stopLabel}</span>
                  </div>
                </div>
              </div>

              {/* Conversation */}
              <div className="flex flex-1 flex-col justify-center gap-3 px-3.5 py-3">
                {/* Visitor Question */}
                <div className="flex justify-end">
                  <div
                    className="max-w-[82%] rounded-[14px] rounded-br-[4px] px-3.5 py-2 text-[12.5px] leading-[1.45]"
                    style={{
                      backgroundColor: 'var(--widget-user-bg)',
                      color: 'var(--widget-user-text)',
                    }}
                  >
                    {scenario.userQuestion}
                  </div>
                </div>

                {/* GuideKit Response */}
                <div className="flex items-end gap-2">
                  <div className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
                    <Image
                      src={scenario.mascotSrc}
                      alt=""
                      width={24}
                      height={24}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div
                    className="max-w-[84%] rounded-[14px] rounded-bl-[4px] border px-3.5 py-2.5 text-[12.5px] leading-[1.48]"
                    style={{
                      backgroundColor: 'var(--widget-bot-bg)',
                      borderColor: 'var(--widget-bot-border)',
                      color: 'var(--widget-bot-text)',
                    }}
                  >
                    {scenario.botReply}
                  </div>
                </div>
              </div>

              {/* Composer */}
              <div
                className="border-t px-3.5 py-3"
                style={{ borderColor: 'var(--widget-divider)' }}
              >
                <div
                  className="flex items-center justify-between gap-2 rounded-full border py-1.5 pl-4 pr-1.5"
                  style={{
                    backgroundColor: 'var(--widget-input-bg)',
                    borderColor: 'var(--widget-input-border)',
                  }}
                >
                  <span
                    className="truncate text-[12.5px]"
                    style={{ color: 'var(--widget-subtle)' }}
                  >
                    Message GuideKit...
                  </span>
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--widget-send-bg)',
                      color: 'var(--widget-send-text)',
                    }}
                  >
                    <ArrowUp size={14} strokeWidth={2} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Quiet Use-Case Selector */}
      <div
        role="tablist"
        aria-label="Chatbot use case examples"
        className="relative z-10 mt-1 flex flex-wrap items-center justify-center gap-1.5"
      >
        {CHATBOT_SCENARIOS.map((scenario, index) => {
          const isSelected = index === activeIndex
          return (
            <button
              key={scenario.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveIndex(index)}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                isSelected
                  ? 'border-[var(--nav-btn-border)] bg-[var(--theme-pill-active)] text-[var(--nav-link-hover)]'
                  : 'border-transparent text-[var(--nav-link)] hover:text-[var(--nav-link-hover)]'
              }`}
            >
              <Image
                src={scenario.mascotSrc}
                alt=""
                width={14}
                height={14}
                className="h-3.5 w-3.5 rounded-full object-cover"
              />
              <span>{scenario.tabLabel}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
