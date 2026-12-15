'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { api } from '@/lib/api'
import type { Analytics } from '@/lib/types'
import a from './AnalyticsWorkspace.module.css'

interface AnalyticsTabProps {
  projectId: string
}

type TrendPoint = {
  day: string
  chat: number
  heals: number
}

const DAY_LABEL = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const FULL_DAY = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

function compact(n: number) {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

function pct(part: number, whole: number) {
  if (!whole) return 0
  return Math.round((part / whole) * 100)
}

function usePlotWidth() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0
      setWidth(next)
    })
    observer.observe(el)
    setWidth(el.clientWidth)
    return () => observer.disconnect()
  }, [])

  return { ref, width }
}

/* ---------- Trend chart ---------- */

function TrendChart({ points }: { points: TrendPoint[] }) {
  const { ref, width } = usePlotWidth()
  const [active, setActive] = useState<number | null>(null)

  const max = useMemo(() => {
    const peak = points.reduce((m, p) => Math.max(m, p.chat, p.heals), 0)
    if (peak <= 0) return 4
    const step = Math.max(1, Math.ceil(peak / 4))
    return step * 4
  }, [points])

  const height = 176
  const count = points.length
  const xFor = (index: number) => (count <= 1 ? 0 : (index / (count - 1)) * width)
  const yFor = (value: number) => height - (value / max) * height

  const linePath = (key: 'chat' | 'heals') => {
    if (!count) return ''
    return points
      .map((point, index) => {
        const x = xFor(index)
        const y = yFor(point[key])
        return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
      })
      .join(' ')
  }

  const handlePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!count || width === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    setActive(Math.round(ratio * (count - 1)))
  }

  const handleKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!count) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      setActive((curr) => Math.min(count - 1, (curr ?? -1) + 1))
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setActive((curr) => Math.max(0, (curr ?? count) - 1))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActive(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActive(count - 1)
    } else if (event.key === 'Escape') {
      setActive(null)
    }
  }

  const activePoint = active !== null ? points[active] : null
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((max / 4) * i))

  return (
    <div>
      <div className={a.chartFrame}>
        <div
          ref={ref}
          className={a.plot}
          tabIndex={0}
          role="group"
          aria-label="Daily activity chart. Use the arrow keys to read each day, or switch to the table view."
          onPointerMove={handlePointer}
          onPointerLeave={() => setActive(null)}
          onKeyDown={handleKey}
          onBlur={() => setActive(null)}
        >
          <span className={a.visuallyHidden} aria-live="polite">
            {activePoint
              ? `${FULL_DAY.format(new Date(`${activePoint.day}T00:00:00`))}: ${activePoint.chat} chat messages, ${activePoint.heals} AI heals.`
              : ''}
          </span>

          {ticks.map((tick) => (
            <span key={tick} className={a.gridline} style={{ top: `${yFor(tick)}px` }}>
              <span className={a.axisLabel}>{compact(tick)}</span>
            </span>
          ))}

          <svg
            className={a.plotSvg}
            viewBox={`0 0 ${Math.max(width, 1)} ${height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={linePath('chat')}
              fill="none"
              stroke="var(--a-series-1)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={linePath('heals')}
              fill="none"
              stroke="var(--a-series-2)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />

            {activePoint ? (
              <>
                <circle
                  cx={xFor(active!)}
                  cy={yFor(activePoint.chat)}
                  r={4}
                  fill="var(--a-series-1)"
                  stroke="var(--a-canvas)"
                  strokeWidth={2}
                />
                <circle
                  cx={xFor(active!)}
                  cy={yFor(activePoint.heals)}
                  r={4}
                  fill="var(--a-series-2)"
                  stroke="var(--a-canvas)"
                  strokeWidth={2}
                />
              </>
            ) : (
              <>
                <circle
                  cx={xFor(count - 1)}
                  cy={yFor(points[count - 1]?.chat ?? 0)}
                  r={3.5}
                  fill="var(--a-series-1)"
                  stroke="var(--a-canvas)"
                  strokeWidth={2}
                />
                <circle
                  cx={xFor(count - 1)}
                  cy={yFor(points[count - 1]?.heals ?? 0)}
                  r={3.5}
                  fill="var(--a-series-2)"
                  stroke="var(--a-canvas)"
                  strokeWidth={2}
                />
              </>
            )}
          </svg>

          {active !== null ? (
            <span className={a.crosshair} style={{ left: `${xFor(active)}px` }} />
          ) : null}

          {activePoint ? (
            <div
              className={a.tooltip}
              style={{
                left: `${Math.min(Math.max(xFor(active!) - 66, 0), Math.max(width - 140, 0))}px`,
              }}
            >
              <span className={a.tooltipDate}>
                {FULL_DAY.format(new Date(`${activePoint.day}T00:00:00`))}
              </span>
              <div className={a.tooltipRow}>
                <span className={a.tooltipKey}>
                  <span className={a.lineKey} style={{ background: 'var(--a-series-1)' }} />
                  Chats
                </span>
                <span className={a.tooltipValue}>{activePoint.chat}</span>
              </div>
              <div className={a.tooltipRow}>
                <span className={a.tooltipKey}>
                  <span className={a.lineKey} style={{ background: 'var(--a-series-2)' }} />
                  AI heals
                </span>
                <span className={a.tooltipValue}>{activePoint.heals}</span>
              </div>
            </div>
          ) : null}
        </div>

        <div className={a.xLabels} aria-hidden="true">
          {count > 0 ? (
            <>
              <span className={a.xLabel} style={{ left: 0, transform: 'none' }}>
                {DAY_LABEL.format(new Date(`${points[0].day}T00:00:00`))}
              </span>
              <span className={a.xLabel} style={{ left: `${width / 2}px` }}>
                {DAY_LABEL.format(new Date(`${points[Math.floor((count - 1) / 2)].day}T00:00:00`))}
              </span>
              <span className={a.xLabel} style={{ left: width, transform: 'translateX(-100%)' }}>
                {DAY_LABEL.format(new Date(`${points[count - 1].day}T00:00:00`))}
              </span>
            </>
          ) : null}
        </div>
      </div>

      <div className={a.legend}>
        <span className={a.legendItem}>
          <span className={a.legendSwatch} style={{ background: 'var(--a-series-1)' }} />
          Chat messages
        </span>
        <span className={a.legendItem}>
          <span className={a.legendSwatch} style={{ background: 'var(--a-series-2)' }} />
          AI DOM heals
        </span>
      </div>
    </div>
  )
}

/* ---------- Tier ladder ---------- */

const TIERS = [
  { key: 'primary', label: 'Primary match', hint: 'Exact selector', className: a.ord1, field: 'matched_primary' },
  { key: 'fingerprint', label: 'Fingerprint', hint: 'Structural fallback', className: a.ord2, field: 'matched_fingerprint' },
  { key: 'ai', label: 'AI healed', hint: 'Model-assisted', className: a.ord3, field: 'healed_by_ai' },
  { key: 'fallback', label: 'Text fallback', hint: 'Banner, no highlight', className: a.ord4, field: 'fallback_to_text' },
] as const

function TierLadder({ resolution }: { resolution: Analytics['resolution'] }) {
  const total =
    resolution.matched_primary +
      resolution.matched_fingerprint +
      resolution.healed_by_ai +
      resolution.fallback_to_text || 0

  if (total === 0) {
    return (
      <div className={a.empty}>
        <p className={a.emptyTitle}>No step resolutions yet</p>
        <p className={a.emptyText}>
          Resolution tiers appear once visitors run a published tour.
        </p>
      </div>
    )
  }

  return (
    <div className={a.tierList}>
      {TIERS.map((tier) => {
        const value = resolution[tier.field]
        const share = pct(value, total)
        return (
          <div key={tier.key} className={a.tierRow}>
            <div>
              <span className={a.tierName}>{tier.label}</span>
              <span className={a.tierHint}>{tier.hint}</span>
            </div>
            <div
              className={a.tierBarTrack}
              role="img"
              aria-label={`${tier.label}: ${share}% (${value} of ${total})`}
            >
              <div
                className={`${a.tierBar} ${tier.className}`}
                style={{ width: `${share}%` }}
              />
            </div>
            <div className={a.tierValue}>
              {share}%
              <span className={a.tierCount}>{value}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ---------- Intent split ---------- */

function IntentSplit({ chat }: { chat: Analytics['chat'] }) {
  const total = chat.total_messages
  const tours = chat.by_route?.feature_match || 0
  const rag = chat.by_route?.rag_answer || 0
  const other = Math.max(0, total - tours - rag)

  if (total === 0) {
    return (
      <div className={a.empty}>
        <p className={a.emptyTitle}>No chat activity yet</p>
        <p className={a.emptyText}>
          Routing data appears after the widget answers its first message.
        </p>
      </div>
    )
  }

  const rows = [
    {
      name: 'Workflow matches',
      desc: 'Started a guided tour straight from chat',
      value: tours,
      share: pct(tours, total),
      color: 'var(--a-series-1)',
    },
    {
      name: 'Knowledge answers',
      desc: 'Answered from indexed docs with RAG',
      value: rag,
      share: pct(rag, total),
      color: 'var(--a-series-2)',
    },
    {
      name: 'Other',
      desc: 'Greetings, fallbacks, and free-form replies',
      value: other,
      share: pct(other, total),
      color: 'color-mix(in srgb, var(--a-text) 26%, transparent)',
    },
  ]

  return (
    <div>
      <div
        className={a.splitBar}
        role="img"
        aria-label={rows.map((r) => `${r.name}: ${r.share}%`).join('. ')}
      >
        {rows.map((row) =>
          row.value > 0 ? (
            <span
              key={row.name}
              className={a.splitSegment}
              style={{ flexGrow: row.value, background: row.color }}
            />
          ) : null
        )}
      </div>

      <div className={a.rows}>
        {rows.map((row) => (
          <div key={row.name} className={a.row}>
            <div className={a.rowMain}>
              <span className={a.rowSwatch} style={{ background: row.color }} aria-hidden="true" />
              <div>
                <span className={a.rowName}>{row.name}</span>
                <span className={a.rowDesc}>{row.desc}</span>
              </div>
            </div>
            <div className={a.rowValue}>
              {row.share}%
              <span className={a.rowCount}>{row.value} messages</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Tab ---------- */

export function AnalyticsTab({ projectId }: AnalyticsTabProps) {
  const [data, setData] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showTable, setShowTable] = useState(false)

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true)
      else setLoading(true)
      setError(null)
      try {
        setData(await api.analytics.get(projectId))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [projectId]
  )

  useEffect(() => {
    void fetchAnalytics()
  }, [fetchAnalytics])

  const trendPoints: TrendPoint[] = useMemo(() => {
    if (!data?.usage_daily?.length) return []
    return [...data.usage_daily]
      .sort((x, y) => (x.day < y.day ? -1 : 1))
      .map((row) => ({ day: row.day.slice(0, 10), chat: row.chat_messages, heals: row.ai_resolutions }))
  }, [data])

  if (loading) {
    return (
      <div className={a.analytics} role="status" aria-label="Loading analytics" aria-busy="true">
        <div className={a.header}>
          <div>
            <div className={a.skeletonBlock} style={{ width: 240, height: 20 }} />
            <div className={a.skeletonBlock} style={{ width: 320, height: 13, marginTop: 10 }} />
          </div>
        </div>
        <div className={a.skeletonKpis}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={a.skeletonBlock} />
          ))}
        </div>
        <div className={a.skeletonChart} />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className={a.analytics}>
        <div className={a.errorState} role="alert">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} aria-hidden="true" />
            {error || 'Analytics unavailable.'}
          </span>
          <button type="button" className={a.retryButton} onClick={() => void fetchAnalytics()}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  const tours = data.tours
  const resolution = data.resolution
  const completionRate = pct(tours.completed, tours.started)
  const resolutionTotal =
    resolution.matched_primary +
    resolution.matched_fingerprint +
    resolution.healed_by_ai +
    resolution.fallback_to_text
  const healthyRate = pct(
    resolution.matched_primary + resolution.matched_fingerprint,
    resolutionTotal
  )
  const aiShare = pct(resolution.healed_by_ai, resolutionTotal)
  const chatCount = data.chat.total_messages

  const manifest = data.latest_manifest
  const hasAnyActivity =
    tours.started > 0 || chatCount > 0 || resolutionTotal > 0 || trendPoints.length > 0

  return (
    <div className={a.analytics}>
      <header className={a.header}>
        <div>
          <h2 className={a.title}>Analytics &amp; runtime health</h2>
          <p className={a.subtitle}>
            Tour completion, chat routing, and how reliably guides find their targets on the
            live site.
          </p>
        </div>

        <div className={a.headerMeta}>
          {manifest ? (
            <span className={a.metaText}>
              Manifest <strong>v{manifest.manifest_version}</strong> ·{' '}
              {DAY_LABEL.format(new Date(manifest.published_at))}
            </span>
          ) : (
            <span className={a.metaText}>Not published yet</span>
          )}
          <button
            type="button"
            className={a.iconButton}
            onClick={() => void fetchAnalytics(true)}
            disabled={refreshing}
            aria-label="Refresh analytics"
            title="Refresh analytics"
          >
            <RefreshCw
              size={15}
              strokeWidth={1.75}
              className={refreshing ? a.spin : undefined}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {!hasAnyActivity ? (
        <div className={a.empty}>
          <p className={a.emptyTitle}>No telemetry yet</p>
          <p className={a.emptyText}>
            Numbers appear here after visitors open the widget or run a published tour.
          </p>
        </div>
      ) : (
        <>
          <div className={`${a.kpis} ${refreshing ? a.refreshing : ''}`}>
            <div className={a.kpi}>
              <span className={a.kpiLabel}>Tour completion</span>
              <span className={a.kpiValue}>{completionRate}%</span>
              <span className={a.kpiFoot}>
                {compact(tours.completed)} finished · {compact(tours.started)} started
              </span>
            </div>

            <div className={a.kpi}>
              <span className={a.kpiLabel}>Chat messages</span>
              <span className={a.kpiValue}>{compact(chatCount)}</span>
              <span className={a.kpiFoot}>
                across {compact(data.chat.total_sessions)} sessions
              </span>
            </div>

            <div className={a.kpi}>
              <span className={a.kpiLabel}>Healed by AI</span>
              <span className={a.kpiValue}>{compact(resolution.healed_by_ai)}</span>
              <span className={a.kpiFoot}>{aiShare}% of step resolutions</span>
            </div>

            <div className={a.kpi}>
              <span className={a.kpiLabel}>Direct DOM matches</span>
              <span className={a.kpiValue}>{healthyRate}%</span>
              <span className={a.kpiFoot}>Tier 1 &amp; 2, no model call</span>
            </div>
          </div>

          <section className={a.section} aria-labelledby="analytics-activity">
            <div className={a.sectionHead}>
              <div>
                <h3 id="analytics-activity" className={a.sectionTitle}>
                  Daily activity
                </h3>
                <p className={a.sectionDesc}>
                  Chat volume against automated DOM repairs, rolled up daily.
                </p>
              </div>
              <div className={a.sectionMeta}>
                {trendPoints.length > 0 ? (
                  <button
                    type="button"
                    className={a.textButton}
                    onClick={() => setShowTable((v) => !v)}
                    aria-pressed={showTable}
                  >
                    {showTable ? 'Show chart' : 'Show table'}
                  </button>
                ) : null}
              </div>
            </div>

            {trendPoints.length === 0 ? (
              <div className={a.empty}>
                <p className={a.emptyTitle}>No daily rollup yet</p>
                <p className={a.emptyText}>
                  Usage is aggregated once the widget serves traffic for a full day.
                </p>
              </div>
            ) : showTable ? (
              <div className={a.tableWrap}>
                <table className={a.dataTable}>
                  <thead>
                    <tr>
                      <th scope="col">Day</th>
                      <th scope="col">Chat messages</th>
                      <th scope="col">AI heals</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...trendPoints].reverse().map((point) => (
                      <tr key={point.day}>
                        <td>{FULL_DAY.format(new Date(`${point.day}T00:00:00`))}</td>
                        <td>{point.chat}</td>
                        <td>{point.heals}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <TrendChart points={trendPoints} />
            )}
          </section>

          <div className={a.detailGrid}>
            <section className={a.section} aria-labelledby="analytics-resolution">
              <div className={a.sectionHead}>
                <div>
                  <h3 id="analytics-resolution" className={a.sectionTitle}>
                    Resolution tiers
                  </h3>
                  <p className={a.sectionDesc}>
                    How targets were found. Lower tiers are healthy; higher tiers mean the DOM moved.
                  </p>
                </div>
                <span className={a.sectionMeta}>{compact(resolutionTotal)} steps</span>
              </div>
              <TierLadder resolution={resolution} />
            </section>

            <section className={a.section} aria-labelledby="analytics-intent">
              <div className={a.sectionHead}>
                <div>
                  <h3 id="analytics-intent" className={a.sectionTitle}>
                    Chat routing
                  </h3>
                  <p className={a.sectionDesc}>
                    Where visitor questions ended up: a guided tour, a doc answer, or neither.
                  </p>
                </div>
                <span className={a.sectionMeta}>{compact(chatCount)} messages</span>
              </div>
              <IntentSplit chat={data.chat} />
            </section>
          </div>
        </>
      )}
    </div>
  )
}
