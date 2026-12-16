'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Check, Copy } from 'lucide-react'
import { GUIDEKIT_PACKAGE_NAME, GUIDEKIT_SCRIPT_URL, resolveClientScriptUrl } from '@/lib/guidekitInstall'
import { CodeEditor } from '@/components/ui/CodeEditor'
import { useLandingTheme } from './LandingTheme'
import styles from './Landing.module.css'

type StackId = 'script' | 'nextjs' | 'react' | 'sveltekit' | 'vue'

interface StackSnippet {
  id: StackId
  label: string
  file: string
  language: string
  iconSrc?: string
  isNextMark?: boolean
  code: string
}

function VueIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M2 4H6.4L12 13.7L17.6 4H22L12 21.2L2 4Z" fill="#41B883" />
      <path d="M6.4 4H10.1L12 7.3L13.9 4H17.6L12 13.7L6.4 4Z" fill="#35495E" />
    </svg>
  )
}

function buildSnippets(scriptUrl: string): StackSnippet[] {
  return [
    {
      id: 'script',
      label: 'Script',
      file: 'index.html',
      language: 'html',
      iconSrc: '/images/stacks/js.png',
      code: `<script
  src="${scriptUrl}"
  data-guidekit-key="gk_pk_live_YOUR_KEY"
  data-locale="en"
  defer
></script>`,
    },
  {
    id: 'nextjs',
    label: 'Next.js',
    file: 'app/GuideKitLoader.tsx',
    language: 'typescript',
    iconSrc: '/images/stacks/nextjs.png',
    isNextMark: true,
    code: `'use client'

import { useEffect } from 'react'

export function GuideKitLoader() {
  useEffect(() => {
    void import('${GUIDEKIT_PACKAGE_NAME}').then(({ GuideKit }) =>
      GuideKit.init({
        apiKey: process.env.NEXT_PUBLIC_GUIDEKIT_KEY!,
        locale: 'en',
      })
    )
  }, [])

  return null
}`,
  },
  {
    id: 'react',
    label: 'React',
    file: 'src/main.tsx',
    language: 'typescript',
    iconSrc: '/images/stacks/react.png',
    code: `import { GuideKit } from '${GUIDEKIT_PACKAGE_NAME}'

void GuideKit.init({
  apiKey: import.meta.env.VITE_GUIDEKIT_KEY,
  locale: 'en',
})`,
  },
  {
    id: 'sveltekit',
    label: 'Svelte',
    file: 'src/routes/+layout.svelte',
    language: 'html',
    iconSrc: '/images/stacks/svelte.png',
    code: `<script lang="ts">
  import { onMount } from 'svelte'
  import { PUBLIC_GUIDEKIT_KEY } from '$env/static/public'

  onMount(async () => {
    const { GuideKit } = await import('${GUIDEKIT_PACKAGE_NAME}')
    await GuideKit.init({ apiKey: PUBLIC_GUIDEKIT_KEY, locale: 'en' })
  })
</script>

<slot />`,
  },
  {
    id: 'vue',
    label: 'Vue',
    file: 'src/main.ts',
    language: 'typescript',
    code: `import { createApp } from 'vue'
import { GuideKit } from '${GUIDEKIT_PACKAGE_NAME}'
import App from './App.vue'

createApp(App).mount('#app')

void GuideKit.init({
  apiKey: import.meta.env.VITE_GUIDEKIT_KEY,
  locale: 'en',
})`,
    },
  ]
}

export function IntegrationPreview() {
  const { resolvedTheme } = useLandingTheme()
  const [selectedId, setSelectedId] = useState<StackId>('script')
  const [copied, setCopied] = useState(false)
  const [scriptUrl, setScriptUrl] = useState(GUIDEKIT_SCRIPT_URL)

  useEffect(() => {
    setScriptUrl(resolveClientScriptUrl())
  }, [])

  const snippets = useMemo(() => buildSnippets(scriptUrl), [scriptUrl])
  const current = snippets.find((item) => item.id === selectedId) ?? snippets[0]

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % snippets.length
        : (index - 1 + snippets.length) % snippets.length
    setSelectedId(snippets[nextIndex].id)
  }

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className={styles.sectionTitle}>One snippet. Any stack.</h2>
          <p className="mt-2 max-w-[56ch] text-[16px] leading-[1.55] text-[var(--muted)]">
            Paste one script tag or initialize the SDK with your publishable key.
          </p>
        </div>

        <Link
          href="/docs"
          className="inline-flex min-h-[44px] items-center gap-2 self-start text-[14px] font-medium text-[var(--text)] underline-offset-4 transition-colors duration-150 hover:text-[var(--accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:self-auto"
        >
          <span>Read docs</span>
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 overflow-hidden rounded-[6px] border border-[var(--line)] bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2">
          <div
            role="tablist"
            aria-label="Choose framework integration snippet"
            className="flex flex-wrap items-center gap-1"
          >
            {snippets.map((snippet, idx) => {
              const isSelected = snippet.id === selectedId
              return (
                <button
                  key={snippet.id}
                  id={`tab-${snippet.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`panel-${snippet.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => {
                    setSelectedId(snippet.id)
                    setCopied(false)
                  }}
                  onKeyDown={(e) => handleKeyDown(e, idx)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-[4px] px-3 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    isSelected
                      ? 'border border-[var(--line)] bg-[var(--raised)] text-[var(--text)]'
                      : 'border border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {snippet.iconSrc ? (
                    <Image
                      src={snippet.iconSrc}
                      alt=""
                      width={16}
                      height={16}
                      className={`h-4 w-4 shrink-0 object-contain ${
                        snippet.isNextMark ? 'rounded-full ring-1 ring-[var(--line)]' : 'rounded-[2px]'
                      }`}
                    />
                  ) : (
                    <VueIcon />
                  )}
                  <span>{snippet.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[13px] text-[var(--subtle)] sm:inline">
              {current.file}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy integration snippet"
              className="inline-flex min-h-[44px] min-w-[92px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] border border-[var(--control)] bg-[var(--bg)] px-3 text-[13px] font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {copied ? (
                <Check size={16} strokeWidth={1.75} className="text-[var(--success)]" aria-hidden="true" />
              ) : (
                <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div id={`panel-${current.id}`} role="tabpanel" aria-labelledby={`tab-${current.id}`}>
          <CodeEditor
            file={current.file}
            code={current.code}
            language={current.language}
            fixedHeight={372}
            theme={resolvedTheme}
          />
        </div>
      </div>
    </div>
  )
}
