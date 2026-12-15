'use client'

import { useState, useEffect, useCallback } from 'react'
import { Activity, Hash, Clock, MapPin, CheckCircle2 } from 'lucide-react'
import { api } from '@/lib/api'
import { Skeleton } from '@heroui/react/skeleton'
import { Alert } from '@heroui/react/alert'
import { toast } from '@heroui/react/toast'
import { HealDiffViewer } from './HealDiffViewer'
import type { HealSuggestion } from '@/lib/types'

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected'

interface HealSuggestionsTabProps {
  projectId: string
}

export function HealSuggestionsTab({ projectId }: HealSuggestionsTabProps) {
  const [suggestions, setSuggestions] = useState<HealSuggestion[]>([])
  const [filter, setFilter] = useState<FilterStatus>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewingId, setReviewingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.healSuggestions.list(
        projectId,
        filter === 'all' ? undefined : filter
      )
      setSuggestions(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load heal suggestions')
    } finally {
      setLoading(false)
    }
  }, [projectId, filter])

  useEffect(() => {
    load()
  }, [load])

  const handleReview = async (id: string, action: 'approve' | 'reject') => {
    setReviewingId(id)
    try {
      await api.healSuggestions.review(projectId, id, action)
      toast.success(action === 'approve' ? 'Suggestion approved into draft.' : 'Suggestion rejected.')
      await load()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `Failed to ${action} suggestion`
      toast.danger(msg)
    } finally {
      setReviewingId(null)
    }
  }

  const filterTabs: { id: FilterStatus; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending Review' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
  ]

  return (
    <div className="flex flex-col gap-5">


      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-[var(--line)] pb-1">
        {filterTabs.map((tab) => {
          const isActive = filter === tab.id
          const count =
            tab.id === 'all'
              ? suggestions.length
              : suggestions.filter((s) => s.status === tab.id).length

          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`-mb-[1px] inline-flex min-h-10 items-center gap-2 border-b-2 px-3.5 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'border-[var(--accent)] text-[var(--text)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className="rounded-[4px] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-[6px]" />
          <Skeleton className="h-32 w-full rounded-[6px]" />
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <Alert status="danger" className="rounded-[6px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-4 text-[var(--danger)]">
          <Alert.Indicator>
            <Activity size={18} />
          </Alert.Indicator>
          <Alert.Content>
            <Alert.Title className="text-sm font-semibold">Error Loading Inbox</Alert.Title>
            <Alert.Description className="mt-1 text-xs">{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      {/* Empty State */}
      {!loading && !error && suggestions.length === 0 && (
        <div className="rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center text-[var(--muted)]">
          <p className="m-0 mb-1 text-sm font-semibold text-[var(--text)]">
            No heal suggestions in this category
          </p>
          <p className="m-0 mx-auto max-w-md text-xs text-[var(--muted)]">
            When customer web apps encounter altered DOM trees, the Tier 3 AI engine repairs them and posts 1-click approvals here.
          </p>
        </div>
      )}

      {/* Suggestions List */}
      {!loading && !error && (
        <div className="flex flex-col gap-3">
          {suggestions.map((s) => {
            const confidence = s.confidence ?? 0
            const isReviewed = s.status === 'approved' || s.status === 'rejected'
            const isReviewing = reviewingId === s.id

            return (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--control)]"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {s.feature_slug && (
                      <code className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text)]">
                        {s.feature_slug}
                      </code>
                    )}
                    {s.guide_id && (
                      <span className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent)]">
                        {s.guide_id}
                      </span>
                    )}
                    {s.route_pattern && (
                      <div className="flex items-center gap-1 text-xs text-[var(--muted)]">
                        <MapPin size={12} className="text-[var(--subtle)]" />
                        <span>{s.route_pattern}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-2 text-[11px] font-medium tabular-nums text-[var(--text)]">
                      {Math.round(confidence * 100)}% confidence
                    </span>
                    {isReviewed && (
                      <span
                        className={`inline-flex h-6 items-center rounded-[4px] px-2 text-[11px] font-medium capitalize ${
                          s.status === 'approved'
                            ? 'bg-[var(--success)]/15 text-[var(--success)]'
                            : 'bg-[var(--danger)]/15 text-[var(--danger)]'
                        }`}
                      >
                        {s.status}
                      </span>
                    )}
                  </div>
                </div>

                {/* Diff Viewer */}
                <HealDiffViewer
                  oldSelector={null}
                  newSelector={s.suggested_selector}
                />

                {/* Footer Metadata & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
                  <div className="flex items-center gap-3.5 text-xs tabular-nums text-[var(--subtle)]">
                    <span className="flex items-center gap-1">
                      <Hash size={12} />
                      <span>{s.occurrences} occurrence{s.occurrences !== 1 ? 's' : ''}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      <span>{new Date(s.last_seen_at).toLocaleDateString()}</span>
                    </span>
                  </div>

                  {!isReviewed && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => handleReview(s.id, 'reject')}
                        className="inline-flex h-10 items-center justify-center rounded-[4px] border border-[var(--control)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-45"
                      >
                        Reject
                      </button>

                      <button
                        type="button"
                        disabled={isReviewing}
                        onClick={() => handleReview(s.id, 'approve')}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[4px] bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-45"
                      >
                        <CheckCircle2 size={14} />
                        <span>{isReviewing ? 'Approving…' : 'Approve into Draft'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
