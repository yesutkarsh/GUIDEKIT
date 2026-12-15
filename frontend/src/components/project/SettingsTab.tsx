'use client'

import { KeyboardEvent, useEffect, useState } from 'react'
import { KeyRound, Palette, ShieldCheck } from 'lucide-react'
import type { Project } from '@/lib/types'
import { SecuritySettingsPanel } from './SecuritySettingsPanel'
import { SdkSettingsSection } from './SdkSettingsSection'
import { WidgetSettingsPanel } from './WidgetSettingsPanel'
import s from './SettingsWorkspace.module.css'

interface SettingsTabProps {
  projectId: string
  project: Project
  onProjectUpdate: (p: Project) => void
}

const sections = [
  {
    id: 'appearance',
    label: 'Appearance',
    hint: 'Launcher, avatar & prompts',
    icon: Palette,
  },
  {
    id: 'sdk',
    label: 'SDK & keys',
    hint: 'Environment, keys & origins',
    icon: KeyRound,
  },
  {
    id: 'security',
    label: 'Security & access',
    hint: 'Limits, countries & people',
    icon: ShieldCheck,
  },
] as const

type SectionId = (typeof sections)[number]['id']

function isSectionId(value: string): value is SectionId {
  return sections.some((section) => section.id === value)
}

export function SettingsTab({ projectId, project, onProjectUpdate }: SettingsTabProps) {
  const [activeSection, setActiveSection] = useState<SectionId>('appearance')
  const [mountedSections, setMountedSections] = useState<Record<SectionId, boolean>>({
    appearance: true,
    sdk: false,
    security: false,
  })

  const revealSection = (sectionId: SectionId) =>
    setMountedSections((current) =>
      current[sectionId] ? current : ({ ...current, [sectionId]: true } as Record<SectionId, boolean>)
    )

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('section')
    if (requested && isSectionId(requested)) {
      setActiveSection(requested)
      revealSection(requested)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectSection = (sectionId: SectionId) => {
    setActiveSection(sectionId)
    revealSection(sectionId)
    const url = new URL(window.location.href)
    url.searchParams.set('section', sectionId)
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const handleSectionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % sections.length
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + sections.length) % sections.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = sections.length - 1
    }

    if (nextIndex === null) return

    event.preventDefault()
    const next = sections[nextIndex]
    selectSection(next.id)
    document.getElementById(`settings-section-${next.id}`)?.focus()
  }

  return (
    <div className={s.settings}>
      <div className={s.layout}>
        <nav
          className={s.nav}
          role="tablist"
          aria-label="Settings sections"
        >
          {sections.map((section, index) => {
            const isActive = activeSection === section.id
            const Icon = section.icon
            return (
              <button
                key={section.id}
                type="button"
                id={`settings-section-${section.id}`}
                role="tab"
                aria-selected={isActive}
                aria-controls={`settings-panel-${section.id}`}
                tabIndex={isActive ? 0 : -1}
                className={`${s.navItem} ${isActive ? s.navItemActive : ''}`}
                onClick={() => selectSection(section.id)}
                onKeyDown={(event) => handleSectionKeyDown(event, index)}
              >
                <span className={s.navIndicator} aria-hidden="true" />
                <Icon
                  size={16}
                  strokeWidth={isActive ? 2 : 1.75}
                  className={s.navIcon}
                  aria-hidden="true"
                />
                <span className={s.navText}>
                  <span className={s.navLabel}>{section.label}</span>
                  <span className={s.navHint}>{section.hint}</span>
                </span>
              </button>
            )
          })}
        </nav>

        <div className={s.content}>
          {mountedSections.appearance && (
            <div
              id="settings-panel-appearance"
              role="tabpanel"
              aria-labelledby="settings-section-appearance"
              tabIndex={0}
              hidden={activeSection !== 'appearance'}
              className={s.panel}
            >
              <WidgetSettingsPanel
                projectId={projectId}
                project={project}
                onProjectUpdate={onProjectUpdate}
              />
            </div>
          )}

          {mountedSections.sdk && (
            <div
              id="settings-panel-sdk"
              role="tabpanel"
              aria-labelledby="settings-section-sdk"
              tabIndex={0}
              hidden={activeSection !== 'sdk'}
              className={s.panel}
            >
              <SdkSettingsSection
                projectId={projectId}
                project={project}
                onProjectUpdate={onProjectUpdate}
              />
            </div>
          )}

          {mountedSections.security && (
            <div
              id="settings-panel-security"
              role="tabpanel"
              aria-labelledby="settings-section-security"
              tabIndex={0}
              hidden={activeSection !== 'security'}
              className={s.panel}
            >
              <header className={s.sectionHeader}>
                <div>
                  <h2 className={s.sectionTitle}>Security &amp; access</h2>
                  <p className={s.sectionDesc}>
                    Session quotas, country rules, and who can open, edit, or publish this
                    project.
                  </p>
                </div>
              </header>
              <SecuritySettingsPanel project={project} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
