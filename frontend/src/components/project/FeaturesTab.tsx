'use client'

import { useState, useEffect, useCallback, KeyboardEvent } from 'react'
import {
  Lock,
  Layers,
  ChevronRight,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  X,
} from 'lucide-react'
import { api } from '@/lib/api'
import { Spinner } from '@heroui/react/spinner'
import { Alert } from '@heroui/react/alert'
import { Skeleton } from '@heroui/react/skeleton'
import { Tooltip } from '@heroui/react/tooltip'
import { toast } from '@heroui/react/toast'
import { StepDrawer } from './StepDrawer'
import type { FeatureSummary, FeatureDetail, ManifestPublishResult } from '@/lib/types'
import styles from './ProjectWorkspace.module.css'

interface FeaturesTabProps {
  projectId: string
  onPublished?: (result: ManifestPublishResult) => void
}

export function FeaturesTab({ projectId, onPublished }: FeaturesTabProps) {
  const [features, setFeatures] = useState<FeatureSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedFeature, setSelectedFeature] = useState<FeatureDetail | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerLoading, setDrawerLoading] = useState(false)

  // Publishing state
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<ManifestPublishResult | null>(null)
  const [publishError, setPublishError] = useState<string | null>(null)

  const loadFeatures = useCallback(async () => {
    try {
      const data = await api.features.list(projectId)
      setFeatures(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load features')
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    loadFeatures()
  }, [loadFeatures])

  const handleOpen = async (feature: FeatureSummary) => {
    setDrawerOpen(true)
    setDrawerLoading(true)
    try {
      const detail = await api.features.get(projectId, feature.id)
      setSelectedFeature(detail)
    } catch {
      setSelectedFeature(null)
      toast.danger('Failed to load workflow steps.')
    } finally {
      setDrawerLoading(false)
    }
  }

  const handleKeyDown = (e: KeyboardEvent, feature: FeatureSummary) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      handleOpen(feature)
    }
  }

  const handlePublish = async () => {
    setPublishing(true)
    setPublishError(null)
    setPublishResult(null)
    try {
      const res = await api.publisher.publish(projectId)
      setPublishResult(res)
      toast.success(`Manifest v${res.manifest_version} published to CDN.`)
      if (onPublished) onPublished(res)
      await loadFeatures()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish manifest'
      setPublishError(msg)
      toast.danger(msg)
    } finally {
      setPublishing(false)
    }
  }

  const draftCount = features.filter((f) => !!f.draft_version).length
  const publishedCount = features.filter((f) => !!f.published_version).length

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-[6px]" />
        <Skeleton className="h-20 w-full rounded-[6px]" />
        <Skeleton className="h-20 w-full rounded-[6px]" />
        <Skeleton className="h-20 w-full rounded-[6px]" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert status="danger" className="border border-red-400/25 bg-red-500/[0.08] text-red-200 rounded-xl p-4">
        <Alert.Indicator>
          <AlertCircle size={18} />
        </Alert.Indicator>
        <Alert.Content>
          <Alert.Title className="font-semibold text-sm">Failed to load workflows</Alert.Title>
          <Alert.Description className="text-xs mt-1">{error}</Alert.Description>
        </Alert.Content>
      </Alert>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Top Metrics & Action Bar */}
      <div className={styles.featuresTopBar}>
        <div className={styles.featuresMetrics}>
          <span className={styles.featuresCount}>
            {features.length} Workflow{features.length !== 1 ? 's' : ''}
          </span>
          {draftCount > 0 ? (
            <span className={styles.statusPillDraft}>
              <Clock size={12} aria-hidden="true" />
              <span>{draftCount} Pending Draft{draftCount !== 1 ? 's' : ''}</span>
            </span>
          ) : (
            <span className={styles.statusPillPublished}>
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>All Workflows Published</span>
            </span>
          )}
        </div>

        <Tooltip>
          <Tooltip.Trigger>
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing || features.length === 0}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[4px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {publishing ? <Spinner size="sm" color="current" /> : <UploadCloud size={15} strokeWidth={1.75} aria-hidden="true" />}
              <span>
                {publishing
                  ? 'Compiling & Publishing…'
                  : `Publish Manifest to CDN${draftCount > 0 ? ` (${draftCount} Drafts)` : ''}`}
              </span>
            </button>
          </Tooltip.Trigger>
          <Tooltip.Content>
            {draftCount > 0
              ? 'Compile and deploy pending draft workflows to production CDN'
              : 'Manifest is up to date with live CDN'}
          </Tooltip.Content>
        </Tooltip>
      </div>

      {/* Publish Success Banner */}
      {publishResult && (
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--accent)]/40 bg-[var(--surface)] p-4 text-[var(--text)]">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={18} className="shrink-0 text-[var(--success)]" aria-hidden="true" />
            <div className="text-xs text-[var(--muted)]">
              <span className="font-semibold text-[var(--text)]">
                Manifest v{publishResult.manifest_version} successfully deployed!
              </span>{' '}
              Compiled {publishResult.feature_count} features ({publishResult.byte_size} bytes).
              ETag: <code className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[var(--text)]">{publishResult.etag}</code>
            </div>
          </div>
          <button
            onClick={() => setPublishResult(null)}
            className="rounded-[4px] p-1 text-[var(--subtle)] transition-colors hover:text-[var(--text)]"
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Publish Error Banner */}
      {publishError && (
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-4 text-[var(--danger)]">
          <div className="flex items-center gap-2 text-xs">
            <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
            <span>{publishError}</span>
          </div>
          <button
            onClick={() => setPublishError(null)}
            className="p-1 text-[var(--danger)] hover:opacity-75"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Features List */}
      {features.length === 0 ? (
        <div className={styles.emptyStateCard}>
          <div className={styles.emptyStateIcon}>
            <Layers size={22} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className={styles.emptyStateTitle}>No workflows captured yet</h2>
          <p className={styles.emptyStateText}>
            Open your project in the GuideKit VS Code extension. Highlight any UI element in your source code and press{' '}
            <kbd className={styles.kbdPill}>Cmd + Shift + G</kbd> to capture procedural tour steps.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[6px] border border-[var(--line)] bg-[var(--surface)]">
          {/* Table Header Row */}
          <div className="hidden grid-cols-[1fr_120px_100px_40px] items-center border-b border-[var(--line)] bg-[var(--bg)] px-5 py-3 text-xs font-medium text-[var(--subtle)] sm:grid">
            <span>Workflow</span>
            <span>Status</span>
            <span>Steps</span>
            <span className="sr-only text-right">View</span>
          </div>

          <div role="list" aria-label="Workflow list" className="divide-y divide-[var(--line)]">
            {features.map((feature) => {
              const isPublished = !!feature.published_version
              const isDraft = !!feature.draft_version
              const requiresAuth =
                feature.published_version?.requires_auth || feature.draft_version?.requires_auth

              return (
                <div
                  key={feature.id}
                  role="listitem"
                  tabIndex={0}
                  onClick={() => handleOpen(feature)}
                  onKeyDown={(e) => handleKeyDown(e, feature)}
                  className="grid cursor-pointer grid-cols-1 items-center gap-3 px-5 py-4 transition-colors hover:bg-[var(--raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:grid-cols-[1fr_120px_100px_40px] sm:gap-0"
                  aria-label={`Workflow ${feature.slug}, ${feature.step_count} steps`}
                >
                  {/* Left Column: Slug + Auth */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <code className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text)]">
                      {feature.slug}
                    </code>

                    {requiresAuth && (
                      <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--subtle)]" title="Requires authenticated user session">
                        <Lock size={10} aria-hidden="true" />
                        <span>Auth required</span>
                      </span>
                    )}
                  </div>

                  {/* Status Column */}
                  <div className="flex items-center">
                    {isPublished && (
                      <span className="inline-flex h-6 items-center rounded-[4px] border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2 text-[11px] font-medium text-[var(--accent)]">
                        Published
                      </span>
                    )}
                    {isDraft && (
                      <span className="inline-flex h-6 items-center rounded-[4px] border border-[var(--warning)]/35 bg-[var(--warning)]/10 px-2 text-[11px] font-medium text-[var(--warning)]">
                        Draft
                      </span>
                    )}
                    {!isPublished && !isDraft && (
                      <span className="inline-flex h-6 items-center rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-2 text-[11px] font-medium text-[var(--subtle)]">
                        No Version
                      </span>
                    )}
                  </div>

                  {/* Steps Column */}
                  <div className="flex items-center gap-1.5 text-xs tabular-nums text-[var(--muted)]">
                    <span className="font-medium">
                      {feature.step_count} step{feature.step_count !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Action / Chevron Column */}
                  <div className="flex justify-end text-[var(--subtle)]">
                    <ChevronRight size={16} aria-hidden="true" />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Step Drawer */}
      <StepDrawer
        isOpen={drawerOpen}
        onClose={() => {
          setDrawerOpen(false)
          setSelectedFeature(null)
        }}
        feature={selectedFeature}
        loading={drawerLoading}
      />
    </div>
  )
}
