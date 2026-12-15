'use client'

import { MessageSquare, Move, Search, X } from 'lucide-react'
import s from './SettingsWorkspace.module.css'

export type WidgetMascotOption = 'panda' | 'cat' | 'fox' | 'robot' | 'none'
export type WidgetMascotSizeOption = 'sm' | 'md' | 'lg'
export type WidgetPositionOption = 'bottom-left' | 'bottom-center' | 'bottom-right'

const MASCOT_SRC: Record<Exclude<WidgetMascotOption, 'none'>, string> = {
  panda: '/images/mascots/panda.webp',
  cat: '/images/mascots/cat.webp',
  fox: '/images/mascots/fox.webp',
  robot: '/images/mascots/robot.webp',
}

const ALIGN: Record<WidgetPositionOption, string> = {
  'bottom-left': s.canvasLeft,
  'bottom-center': s.canvasCenter,
  'bottom-right': s.canvasRight,
}

const LAUNCHER_SIZE: Record<WidgetMascotSizeOption, number> = { sm: 44, md: 54, lg: 64 }
const LAUNCHER_PILL: Record<WidgetMascotSizeOption, string> = {
  sm: s.launcherPillSm,
  md: s.launcherPillMd,
  lg: s.launcherPillLg,
}

interface WidgetPreviewProps {
  mascot: WidgetMascotOption
  mascotSize: WidgetMascotSizeOption
  position: WidgetPositionOption
  positionLabel: string
  sizeLabel: string
  draggable: boolean
  launcherLabel: string
  assistantName: string
  prompts: string[]
  mode: 'open' | 'launcher'
  onModeChange: (mode: 'open' | 'launcher') => void
}

export function WidgetPreview({
  mascot,
  mascotSize,
  position,
  positionLabel,
  sizeLabel,
  draggable,
  launcherLabel,
  assistantName,
  prompts,
  mode,
  onModeChange,
}: WidgetPreviewProps) {
  const mascotSrc = mascot === 'none' ? null : MASCOT_SRC[mascot]
  const launcherPx = LAUNCHER_SIZE[mascotSize]

  return (
    <aside className={s.previewCol} aria-label="Live widget preview">
      <div className={s.previewCard}>
        <div className={s.previewTop}>
          <div className={s.previewHeading}>
            <span className={s.previewTitle}>Preview</span>
            <span className={s.previewMeta}>
              {positionLabel}
              <span aria-hidden="true">·</span>
              {mascot === 'none' ? 'Icon only' : sizeLabel}
            </span>
          </div>

          <div role="tablist" aria-label="Preview chatbot state" className={s.previewTabs}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'open'}
              onClick={() => onModeChange('open')}
              className={`${s.previewTab} ${mode === 'open' ? s.previewTabActive : ''}`}
            >
              Open
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'launcher'}
              onClick={() => onModeChange('launcher')}
              className={`${s.previewTab} ${mode === 'launcher' ? s.previewTabActive : ''}`}
            >
              Launcher
            </button>
          </div>
        </div>

        <div className={`${s.previewCanvas} ${ALIGN[position]}`}>
          {mode === 'open' ? (
            <div aria-label="Chatbot window preview" className={s.chatWindow}>
              <div className={s.chatHeader}>
                {draggable ? (
                  <span className={s.chatGrip} aria-hidden="true" />
                ) : null}

                <div className={s.chatHeaderRow}>
                  <div className={s.chatIdentity}>
                    {mascotSrc ? (
                      <span className={s.chatAvatar}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={mascotSrc}
                          alt=""
                          width={28}
                          height={30}
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                    ) : (
                      <span className={s.chatAvatarFallback} aria-hidden="true">
                        <Search size={14} strokeWidth={1.9} />
                      </span>
                    )}
                    <span className={s.chatIdentityCopy}>
                      <span className={s.chatName}>{assistantName}</span>
                      <span className={s.chatStatus}>Guided help</span>
                    </span>
                  </div>

                  <div className={s.chatControls}>
                    {draggable ? (
                      <span className={s.chatIcon} aria-hidden="true" title="Draggable handle">
                        <Move size={13} strokeWidth={1.75} />
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onModeChange('launcher')}
                      aria-label="Minimize preview chat"
                      title="Minimize to launcher"
                      className={s.chatIconButton}
                    >
                      <X size={14} strokeWidth={2} />
                    </button>
                  </div>
                </div>
              </div>

              {prompts.length ? (
                <div className={s.chatChips}>
                  {prompts.map((label, index) => (
                    <span key={`${label}-${index}`} className={s.chatChip}>
                      {label}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className={s.chatMessages}>
                <div className={s.chatMessageRow}>
                  {mascotSrc ? (
                    <span className={s.chatMessageAvatar}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mascotSrc}
                        alt=""
                        width={20}
                        height={22}
                        loading="lazy"
                        decoding="async"
                      />
                    </span>
                  ) : (
                    <span className={s.chatMessageIcon} aria-hidden="true">
                      <MessageSquare size={11} strokeWidth={1.8} />
                    </span>
                  )}
                  <p className={s.chatBubble}>
                    Ask how to use this page, or choose a suggested guide below.
                  </p>
                </div>
              </div>

              <div className={s.chatComposer}>
                <span className={s.chatComposerText}>Ask how to use this page…</span>
                <span className={s.chatSend} aria-hidden="true">
                  <Search size={13} strokeWidth={2} />
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onModeChange('open')}
              aria-label="Open preview chat from launcher"
              className={`${s.launcher} ${s.launcherButton}`}
            >
              {mascotSrc ? (
                <span className={s.launcherStack}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mascotSrc}
                    alt={`${mascot} launcher mascot`}
                    width={launcherPx}
                    height={Math.round(launcherPx * 1.06)}
                    loading="lazy"
                    decoding="async"
                    style={{
                      width: `${launcherPx}px`,
                      height: `${Math.round(launcherPx * 1.06)}px`,
                    }}
                    className={s.launcherMascot}
                  />
                  <span className={`${s.launcherPill} ${LAUNCHER_PILL[mascotSize]}`}>
                    <MessageSquare size={13} strokeWidth={1.8} aria-hidden="true" />
                    {launcherLabel}
                  </span>
                </span>
              ) : (
                <span className={s.launcherIcon}>
                  <Search size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
              )}
            </button>
          )}
        </div>

        <div className={s.previewFooter}>
          <span className={s.previewHint}>
            {mode === 'open'
              ? 'The window visitors open.'
              : 'The launcher visitors see first.'}
          </span>
        </div>
      </div>
    </aside>
  )
}
