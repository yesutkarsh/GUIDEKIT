'use client'

import { useMemo, useState } from 'react'
import { Check, MessageSquare, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { toast } from '@heroui/react/toast'
import type { Project } from '@/lib/types'
import { WidgetPreview } from './WidgetPreview'
import type {
  WidgetMascotOption,
  WidgetMascotSizeOption,
  WidgetPositionOption,
} from './WidgetPreview'
import s from './SettingsWorkspace.module.css'

export interface WidgetSuggestionChip {
  label: string
  query: string
}

interface WidgetConfig {
  mascot: WidgetMascotOption
  mascotSize: WidgetMascotSizeOption
  position: WidgetPositionOption
  draggable: boolean
  launcherLabel: string
  assistantName: string
  showSuggestions: boolean
  maxSuggestions: number
  suggestions: WidgetSuggestionChip[]
}

const MASCOT_OPTIONS: {
  id: WidgetMascotOption
  label: string
  hint: string
  previewSrc: string | null
}[] = [
  { id: 'panda', label: 'Guide Panda', hint: 'Hoodie', previewSrc: '/images/mascots/panda.webp' },
  { id: 'cat', label: 'Cyber Cat', hint: 'Tuxedo', previewSrc: '/images/mascots/cat.webp' },
  { id: 'fox', label: 'Scout Fox', hint: 'Amber', previewSrc: '/images/mascots/fox.webp' },
  { id: 'robot', label: 'Spark Bot', hint: 'Visor', previewSrc: '/images/mascots/robot.webp' },
  { id: 'none', label: 'Icon Only', hint: 'Minimal', previewSrc: null },
]

const SIZE_OPTIONS: {
  id: WidgetMascotSizeOption
  label: string
}[] = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Medium' },
  { id: 'lg', label: 'Large' },
]

const POSITION_OPTIONS: {
  id: WidgetPositionOption
  label: string
}[] = [
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
]

const AUTO_PREVIEW_PROMPTS = [
  'Quick Tour',
  'Getting Started',
  'Account Setup',
  'Billing Help',
  'Keyboard Shortcuts',
]

function readInitialWidgetConfig(project: Project): WidgetConfig {
  const rawWidget =
    project.chat_settings &&
    typeof project.chat_settings === 'object' &&
    'widget' in project.chat_settings &&
    project.chat_settings.widget &&
    typeof project.chat_settings.widget === 'object'
      ? (project.chat_settings.widget as Record<string, unknown>)
      : {}

  const mascot = rawWidget.mascot
  const mascotSize = rawWidget.mascotSize
  const position = rawWidget.position
  const launcherLabel =
    typeof rawWidget.launcherLabel === 'string' && rawWidget.launcherLabel.trim()
      ? rawWidget.launcherLabel
      : 'Ask Guide'
  const assistantName =
    typeof rawWidget.assistantName === 'string' ? rawWidget.assistantName : ''
  const maxSuggestions =
    typeof rawWidget.maxSuggestions === 'number' &&
    Number.isFinite(rawWidget.maxSuggestions)
      ? Math.min(5, Math.max(1, Math.round(rawWidget.maxSuggestions)))
      : 3
  const suggestions = Array.isArray(rawWidget.suggestions)
    ? rawWidget.suggestions.filter(
      (item): item is WidgetSuggestionChip =>
        Boolean(
          item &&
          typeof item === 'object' &&
          typeof (item as WidgetSuggestionChip).label === 'string' &&
          typeof (item as WidgetSuggestionChip).query === 'string'
        )
    )
    : []

  return {
    mascot:
      mascot === 'panda' ||
      mascot === 'cat' ||
      mascot === 'fox' ||
      mascot === 'robot' ||
      mascot === 'none'
        ? mascot
        : 'panda',
    mascotSize:
      mascotSize === 'sm' || mascotSize === 'md' || mascotSize === 'lg'
        ? mascotSize
        : 'md',
    position:
      position === 'bottom-left' ||
      position === 'bottom-center' ||
      position === 'bottom-right'
        ? position
        : 'bottom-center',
    draggable: rawWidget.draggable === true,
    launcherLabel,
    assistantName,
    showSuggestions: rawWidget.showSuggestions !== false,
    maxSuggestions,
    suggestions,
  }
}

interface WidgetSettingsPanelProps {
  projectId: string
  project: Project
  onProjectUpdate: (project: Project) => void
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={s.switch}
    >
      <span className={s.switchTrack} aria-hidden="true">
        <span className={s.switchThumb} />
      </span>
    </button>
  )
}

export function WidgetSettingsPanel({
  projectId,
  project,
  onProjectUpdate,
}: WidgetSettingsPanelProps) {
  const initial = useMemo(() => readInitialWidgetConfig(project), [project])
  const [mascot, setMascot] = useState<WidgetMascotOption>(initial.mascot)
  const [mascotSize, setMascotSize] = useState<WidgetMascotSizeOption>(initial.mascotSize)
  const [position, setPosition] = useState<WidgetPositionOption>(initial.position)
  const [draggable, setDraggable] = useState<boolean>(initial.draggable)
  const [launcherLabel, setLauncherLabel] = useState<string>(initial.launcherLabel)
  const [assistantName, setAssistantName] = useState<string>(initial.assistantName)
  const [showSuggestions, setShowSuggestions] = useState<boolean>(initial.showSuggestions)
  const [maxSuggestions, setMaxSuggestions] = useState<number>(initial.maxSuggestions)
  const [chipMode, setChipMode] = useState<'auto' | 'custom'>(
    initial.suggestions.length > 0 ? 'custom' : 'auto'
  )
  const [customChips, setCustomChips] = useState<WidgetSuggestionChip[]>(
    initial.suggestions.length > 0
      ? initial.suggestions
      : [{ label: 'Quick Tour', query: 'How do I get started?' }]
  )
  const [previewMode, setPreviewMode] = useState<'open' | 'launcher'>('open')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial))

  const sizeSpec = SIZE_OPTIONS.find((item) => item.id === mascotSize) ?? SIZE_OPTIONS[1]
  const positionSpec = POSITION_OPTIONS.find((item) => item.id === position) ?? POSITION_OPTIONS[1]
  const effectiveLabel = launcherLabel.trim() || 'Ask Guide'
  const effectiveAssistantName = assistantName.trim() || project.name || 'GuideKit'

  const sanitizedChips = useMemo(
    () =>
      chipMode === 'custom'
        ? customChips
          .map((chip) => ({ label: chip.label.trim(), query: chip.query.trim() }))
          .filter((chip) => chip.label && chip.query)
        : [],
    [chipMode, customChips]
  )

  const nextWidgetConfig: WidgetConfig = {
    mascot,
    mascotSize,
    position,
    draggable,
    launcherLabel: effectiveLabel,
    assistantName: assistantName.trim(),
    showSuggestions,
    maxSuggestions,
    suggestions: sanitizedChips,
  }
  const dirty = JSON.stringify(nextWidgetConfig) !== baseline

  const previewPrompts: string[] = !showSuggestions
    ? []
    : chipMode === 'custom'
      ? sanitizedChips.map((chip) => chip.label).slice(0, maxSuggestions)
      : AUTO_PREVIEW_PROMPTS.slice(0, maxSuggestions)

  const handleAddChip = () => {
    if (customChips.length >= 5) return
    setCustomChips((prev) => [...prev, { label: '', query: '' }])
  }

  const handleUpdateChip = (index: number, field: 'label' | 'query', value: string) => {
    setCustomChips((prev) =>
      prev.map((chip, idx) => (idx === index ? { ...chip, [field]: value } : chip))
    )
  }

  const handleRemoveChip = (index: number) => {
    setCustomChips((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleReset = () => {
    setMascot(initial.mascot)
    setMascotSize(initial.mascotSize)
    setPosition(initial.position)
    setDraggable(initial.draggable)
    setLauncherLabel(initial.launcherLabel)
    setAssistantName(initial.assistantName)
    setShowSuggestions(initial.showSuggestions)
    setMaxSuggestions(initial.maxSuggestions)
    setChipMode(initial.suggestions.length > 0 ? 'custom' : 'auto')
    setCustomChips(
      initial.suggestions.length > 0
        ? initial.suggestions
        : [{ label: 'Quick Tour', query: 'How do I get started?' }]
    )
  }

  const handleSave = async () => {
    if (!dirty || saving) return
    setSaving(true)
    try {
      const nextChatSettings = {
        ...(project.chat_settings || {}),
        widget: {
          ...((project.chat_settings?.widget as Record<string, unknown>) || {}),
          ...nextWidgetConfig,
        },
      }
      const updated = await api.projects.patch(projectId, {
        chat_settings: nextChatSettings,
      })
      onProjectUpdate(updated)
      setBaseline(JSON.stringify(nextWidgetConfig))
      setSaved(true)
      toast.success('Chatbot appearance saved.')
      window.setTimeout(() => setSaved(false), 2000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save chatbot settings'
      toast.danger(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="widget-settings-heading">
      <header className={s.sectionHeader}>
        <div>
          <h2 id="widget-settings-heading" className={s.sectionTitle}>
            Chatbot Appearance &amp; Behavior
          </h2>
          <p className={s.sectionDesc}>
            Choose the avatar, placement, labels, and starter prompts. Changes apply to
            installed widgets without reinstalling the SDK.
          </p>
        </div>

        <div className={s.sectionActions}>
          {dirty ? (
            <>
              {!saving ? (
                <button type="button" onClick={handleReset} className={s.buttonGhost}>
                  Discard
                </button>
              ) : null}
              <button type="button" onClick={handleSave} disabled={saving} className={s.buttonPrimary}>
                {saving ? 'Saving…' : 'Save Appearance'}
              </button>
            </>
          ) : (
            <span className={s.savedState} role="status">
              <Check size={14} strokeWidth={2} aria-hidden="true" />
              {saved ? 'Saved' : 'All changes saved'}
            </span>
          )}
        </div>
      </header>

      <div className={s.appearanceGrid}>
        <div className={s.stack}>
          {/* Mascot */}
          <div className={s.group}>
            <div className={s.groupHeader}>
              <div>
                <h3 className={s.groupTitle}>Launcher &amp; avatar</h3>
                <p className={s.groupDesc}>
                  The character visitors see before the chat opens.
                </p>
              </div>
            </div>

            <div role="radiogroup" aria-label="Launcher mascot" className={s.mascotGrid}>
              {MASCOT_OPTIONS.map((option) => {
                const isSelected = mascot === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setMascot(option.id)}
                    className={`${s.mascotTile} ${isSelected ? s.mascotTileActive : ''}`}
                  >
                    <span className={s.mascotCheck} aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                    <span className={s.mascotArt}>
                      {option.previewSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={option.previewSrc}
                          alt=""
                          width={34}
                          height={36}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <MessageSquare
                          size={20}
                          strokeWidth={1.75}
                          className="text-[var(--accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className={s.mascotName}>{option.label}</span>
                    <span className={s.mascotHint}>{option.hint}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Size & position */}
          <div className={s.group}>
            <div className={s.grid2}>
              <div className={s.field}>
                <span className={s.label} id="size-group-label">
                  Mascot size
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="size-group-label"
                  className={s.segmented}
                >
                  {SIZE_OPTIONS.map((opt) => {
                    const isSelected = mascotSize === opt.id
                    const isDisabled = mascot === 'none'
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isDisabled}
                        onClick={() => setMascotSize(opt.id)}
                        className={`${s.segment} ${isSelected && !isDisabled ? s.segmentActive : ''}`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className={s.field}>
                <span className={s.label} id="position-group-label">
                  Screen position
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="position-group-label"
                  className={s.segmented}
                >
                  {POSITION_OPTIONS.map((opt) => {
                    const isSelected = position === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setPosition(opt.id)}
                        className={`${s.segment} ${isSelected ? s.segmentActive : ''}`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Labels */}
          <div className={s.group}>
            <div className={s.groupHeader}>
              <div>
                <h3 className={s.groupTitle}>Labels</h3>
                <p className={s.groupDesc}>Short, human wording works best.</p>
              </div>
            </div>

            <div className={s.grid2}>
              <div className={s.field}>
                <label htmlFor="widget-assistant-name" className={s.label}>
                  Chatbot Header Name
                </label>
                <input
                  id="widget-assistant-name"
                  type="text"
                  maxLength={40}
                  value={assistantName}
                  onChange={(e) => setAssistantName(e.target.value)}
                  placeholder={project.name || 'GuideKit'}
                  className={s.input}
                />
                <p className={s.hint}>Shown at the top of the open chat window.</p>
              </div>

              <div className={s.field}>
                <label htmlFor="widget-launcher-label" className={s.label}>
                  Launcher Button Label
                </label>
                <input
                  id="widget-launcher-label"
                  type="text"
                  maxLength={28}
                  value={launcherLabel}
                  onChange={(e) => setLauncherLabel(e.target.value)}
                  placeholder="Ask Guide"
                  className={s.input}
                />
                <p className={s.hint}>Shown inside the minimized launcher pill.</p>
              </div>
            </div>
          </div>

          {/* Behavior */}
          <div className={s.group}>
            <div className={s.groupHeader}>
              <div>
                <h3 className={s.groupTitle}>Behavior</h3>
                <p className={s.groupDesc}>How much freedom and guidance visitors get.</p>
              </div>
            </div>

            <div className={s.stack}>
              <div className={s.switchRow}>
                <div className={s.switchCopy}>
                  <span className={s.switchTitle}>Draggable chat window</span>
                  <span className={s.switchDesc}>
                    Adds a move handle so visitors can reposition the chat box.
                  </span>
                </div>
                <Toggle
                  checked={draggable}
                  onChange={() => setDraggable((prev) => !prev)}
                  label="Allow visitors to drag chat window"
                />
              </div>

              <div className={s.switchRow}>
                <div className={s.switchCopy}>
                  <span className={s.switchTitle}>Suggested prompt chips</span>
                  <span className={s.switchDesc}>
                    Quick-start prompts displayed above the message stream.
                  </span>
                </div>
                <Toggle
                  checked={showSuggestions}
                  onChange={() => setShowSuggestions((prev) => !prev)}
                  label="Show suggested prompt chips"
                />
              </div>

              {showSuggestions ? (
                <div className={s.stack}>
                  <div className={s.chipAddRow}>
                    <div className={s.segmentedWrap}>
                      <button
                        type="button"
                        onClick={() => setChipMode('auto')}
                        className={`${s.segment} ${chipMode === 'auto' ? s.segmentActive : ''}`}
                      >
                        Auto from workflows
                      </button>
                      <button
                        type="button"
                        onClick={() => setChipMode('custom')}
                        className={`${s.segment} ${chipMode === 'custom' ? s.segmentActive : ''}`}
                      >
                        Custom prompts
                      </button>
                    </div>

                    <div className={s.inlineSelectRow}>
                      <label htmlFor="widget-max-suggestions" className={s.fieldLabel}>
                        Max shown
                      </label>
                      <select
                        id="widget-max-suggestions"
                        value={maxSuggestions}
                        onChange={(e) => setMaxSuggestions(Number(e.target.value))}
                        className={`${s.select} ${s.selectCompact}`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {chipMode === 'custom' ? (
                    <>
                      <div className={s.chipEditor}>
                        {customChips.map((chip, index) => (
                          <div key={index} className={s.chipRow}>
                            <input
                              type="text"
                              value={chip.label}
                              onChange={(e) => handleUpdateChip(index, 'label', e.target.value)}
                              placeholder="Pill label, e.g. Book a ride"
                              aria-label={`Prompt ${index + 1} label`}
                              className={s.input}
                            />
                            <input
                              type="text"
                              value={chip.query}
                              onChange={(e) => handleUpdateChip(index, 'query', e.target.value)}
                              placeholder="Message sent on click"
                              aria-label={`Prompt ${index + 1} message`}
                              className={s.input}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveChip(index)}
                              aria-label={`Remove prompt ${index + 1}`}
                              className={s.iconButton}
                            >
                              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {customChips.length < 5 ? (
                        <button
                          type="button"
                          onClick={handleAddChip}
                          className={`${s.buttonGhost} ${s.addChipButton}`}
                        >
                          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                          Add prompt
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <p className={s.hint}>
                      Automatically shows up to {maxSuggestions} published workflows from this
                      project.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <WidgetPreview
          mascot={mascot}
          mascotSize={mascotSize}
          position={position}
          positionLabel={positionSpec.label}
          sizeLabel={sizeSpec.label}
          draggable={draggable}
          launcherLabel={effectiveLabel}
          assistantName={effectiveAssistantName}
          prompts={previewPrompts}
          mode={previewMode}
          onModeChange={setPreviewMode}
        />
      </div>
    </section>
  )
}
