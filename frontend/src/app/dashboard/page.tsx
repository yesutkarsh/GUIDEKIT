'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { Alert } from '@heroui/react/alert'
import { Button } from '@heroui/react/button'
import { Tooltip } from '@heroui/react/tooltip'
import { toast } from '@heroui/react/toast'
import { useProjects } from '@/hooks/useProjects'
import { useDashboardWorkspace } from '@/contexts/DashboardWorkspaceContext'
import { useAuth } from '@/contexts/AuthContext'
import { ProjectCard } from '@/components/dashboard/ProjectCard'

export default function DashboardPage() {
  const { developer } = useAuth()
  const { activeOrganization } = useDashboardWorkspace()
  const { projects, isLoading, error, refetch } = useProjects(activeOrganization?.id ?? null)
  const [query, setQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const rawName = developer?.display_name || (developer?.email ? developer.email.split('@')[0] : 'there')
  const firstName = rawName.split(' ')[0]
  const capitalizedName = firstName.charAt(0).toUpperCase() + firstName.slice(1)

  const filteredProjects = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return projects
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(normalized) ||
        project.slug.toLowerCase().includes(normalized)
    )
  }, [projects, query])

  const handleRefresh = async () => {
    const succeeded = await refetch()
    if (succeeded) toast.success('Projects refreshed.')
    else toast.danger('Projects could not be refreshed.')
  }

  const openSearch = () => {
    setIsSearchOpen(true)
    window.requestAnimationFrame(() => searchInputRef.current?.focus())
  }

  const closeSearch = () => {
    setQuery('')
    setIsSearchOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] space-y-6 pb-12">
      {/* Preserved user comment:
          <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] text-[#8d97a8] select-none">
            <span className="h-1.5 w-1.5 rounded-full bg-[#52a9ff]" />
            <span>{activeOrganization?.name ?? 'Workspace'}</span>
          </div>
          <h1 className="text-[32px] font-medium leading-none tracking-[-0.025em] text-[#f1f4f9] sm:text-[38px]">
            Hi, {capitalizedName}!
          </h1>
      */}

      <div className="flex flex-col gap-4 border-b border-[var(--dash-divider,#2b3442)] pb-4 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-[var(--gk-ink,#f1f4f9)]">
            Projects
          </h1>
          <span className="text-[13px] font-normal tabular-nums text-[var(--gk-subtle,#8d97a8)] select-none">
            {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <div
            className={`relative h-11 overflow-hidden rounded-lg transition-[width] duration-200 ease-out ${isSearchOpen ? 'min-w-0 flex-1 sm:w-64 sm:flex-none' : 'w-11'
              }`}
          >
            {isSearchOpen ? (
              <>
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--gk-subtle,#8d97a8)]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') closeSearch()
                  }}
                  placeholder="Search projects"
                  aria-label="Search projects"
                  className="h-11 w-full rounded-lg border border-[var(--dash-input-border,rgba(255,255,255,0.12))] bg-[var(--dash-input-bg,#131820)] pl-10 pr-10 text-[13px] text-[var(--gk-ink,#f1f4f9)] outline-none transition-colors placeholder:text-[var(--dash-input-placeholder,#788395)] hover:border-[var(--dash-input-hover-border,rgba(255,255,255,0.2))] focus:border-[var(--gk-accent,#52a9ff)] focus:ring-2 focus:ring-[var(--gk-accent-soft,rgba(82,169,255,0.2))]"
                />
                <button
                  type="button"
                  onClick={closeSearch}
                  className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-[var(--gk-subtle,#8d97a8)] transition-colors hover:bg-[var(--dash-control-hover-bg,rgba(255,255,255,0.07))] hover:text-[var(--gk-ink,#f1f4f9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--gk-accent,#52a9ff)]"
                  aria-label="Close project search"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </>
            ) : (
              <Tooltip>
                <Tooltip.Trigger>
                  <Button
                    className="flex h-11 w-11 min-w-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--dash-control-border,rgba(255,255,255,0.08))] bg-[var(--dash-control-bg,rgba(255,255,255,0.04))] p-0 text-[var(--gk-subtle,#8d97a8)] outline-none transition-colors hover:border-[var(--dash-control-hover-border,rgba(255,255,255,0.14))] hover:bg-[var(--dash-control-hover-bg,rgba(255,255,255,0.08))] hover:text-[var(--gk-ink,#ffffff)] active:scale-95 focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)]"
                    isIconOnly
                    aria-label="Search projects"
                    onPress={openSearch}
                  >
                    <Search size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </Tooltip.Trigger>
                <Tooltip.Content className="rounded border border-[var(--dash-tooltip-border,rgba(255,255,255,0.1))] bg-[var(--dash-tooltip-bg,#181c24)] px-2 py-1 text-xs text-[var(--dash-tooltip-text,#ffffff)] shadow-xl">
                  Search projects
                </Tooltip.Content>
              </Tooltip>
            )}
          </div>

          <Tooltip>
            <Tooltip.Trigger>
              <Button
                className="flex h-11 w-11 min-w-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--dash-control-border,rgba(255,255,255,0.08))] bg-[var(--dash-control-bg,rgba(255,255,255,0.04))] p-0 text-[var(--gk-subtle,#8d97a8)] outline-none transition-colors hover:border-[var(--dash-control-hover-border,rgba(255,255,255,0.14))] hover:bg-[var(--dash-control-hover-bg,rgba(255,255,255,0.08))] hover:text-[var(--gk-ink,#ffffff)] active:scale-95 focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)] disabled:opacity-50"
                isIconOnly
                aria-label="Refresh projects"
                onPress={handleRefresh}
                isDisabled={isLoading}
              >
                <RefreshCw
                  size={15}
                  strokeWidth={1.75}
                  className={isLoading ? 'animate-spin text-[var(--gk-accent,#52a9ff)]' : ''}
                />
              </Button>
            </Tooltip.Trigger>
            <Tooltip.Content className="rounded border border-[var(--dash-tooltip-border,rgba(255,255,255,0.1))] bg-[var(--dash-tooltip-bg,#181c24)] px-2 py-1 text-xs text-[var(--dash-tooltip-text,#ffffff)] shadow-xl">
              Refresh projects
            </Tooltip.Content>
          </Tooltip>

          {activeOrganization && (isLoading || projects.length > 0) ? (
            <Link
              href="/dashboard/projects/new"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-[var(--gk-action,#182d50)] px-3.5 text-[13px] font-semibold text-[var(--gk-action-ink,#ffffff)] outline-none transition-colors hover:bg-[var(--gk-action-hover,#203d67)] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)]"
            >
              <Plus size={15} strokeWidth={2} />
              <span>New project</span>
            </Link>
          ) : !activeOrganization ? (
            <Button
              isDisabled
              className="inline-flex h-11 shrink-0 cursor-not-allowed items-center gap-2 rounded-lg bg-[var(--dash-disabled-bg,#353c49)] px-3.5 text-[13px] font-medium text-[var(--dash-disabled-text,rgba(255,255,255,0.45))]"
            >
              <Plus size={15} strokeWidth={2} />
              <span>New project</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <Alert className="flex flex-col items-stretch justify-between gap-4 rounded-xl border border-[var(--dash-danger-border,rgba(248,113,113,0.25))] bg-[var(--dash-danger-bg,rgba(239,68,68,0.08))] p-4 text-[var(--dash-danger-text,#fecaca)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <AlertCircle size={18} className="shrink-0 text-[var(--dash-danger-icon,#fca5a5)]" />
            <div>
              <span className="block font-semibold text-sm">Projects could not be loaded</span>
              <span className="block text-xs text-[var(--dash-danger-muted,rgba(254,202,202,0.75))]">{error}</span>
            </div>
          </div>
          <Button
            className="min-h-11 rounded-lg border border-[var(--dash-danger-btn-border,rgba(252,165,165,0.2))] bg-[var(--dash-danger-btn-bg,rgba(248,113,113,0.1))] px-4 text-xs font-semibold text-[var(--dash-danger-btn-text,#fee2e2)] transition-colors hover:opacity-90"
            onPress={handleRefresh}
          >
            Retry
          </Button>
        </Alert>
      )}

      {/* Content Area */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          aria-label="Loading projects"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="flex animate-pulse flex-col overflow-hidden rounded-[6px] border border-[var(--dash-card-border,#56657a)] bg-[var(--dash-skeleton-bg,#171c25)] p-0 motion-reduce:animate-none"
            >
              <div className="h-28 w-full bg-[var(--dash-skeleton-band,#283140)]" />
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex h-[21px] items-center">
                    <div className="h-4 w-3/5 rounded-[4px] bg-[var(--dash-skeleton-band,#283140)]" />
                  </div>
                  <div className="mt-1 flex h-[18px] items-center">
                    <div className="h-3 w-2/5 rounded-[4px] bg-[var(--dash-skeleton-sub,#222a36)]" />
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--dash-divider,#2b3442)] pt-3">
                  <div className="flex items-center gap-2">
                    <div className="h-3.5 w-3.5 rounded-full bg-[var(--dash-skeleton-sub,#222a36)]" />
                    <div className="h-5 w-9 rounded-[4px] bg-[var(--dash-skeleton-sub,#222a36)]" />
                  </div>
                  <div className="h-3.5 w-9 rounded-[4px] bg-[var(--dash-skeleton-sub,#222a36)]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--dash-empty-border,rgba(255,255,255,0.15))] bg-[var(--dash-empty-bg,rgba(255,255,255,0.025))] p-12 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--dash-empty-icon-bg,rgba(82,169,255,0.13))] text-[var(--dash-empty-icon-text,#b9d9ff)]">
            <FolderKanban size={22} strokeWidth={1.75} />
          </div>
          <h2 className="text-lg font-semibold text-[var(--gk-ink,#f1f4f9)]">
            No projects in {activeOrganization?.name ?? 'this workspace'}
          </h2>
          <p className="mt-1 mb-5 max-w-md text-sm text-[var(--gk-muted,#b8c0ce)]">
            Use the New project action to connect your website, SaaS, or app to GuideKit.
          </p>
          {activeOrganization && (
            <Link
              href="/dashboard/projects/new"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--gk-action,#182d50)] px-4 text-[13px] font-semibold text-[var(--gk-action-ink,#ffffff)] outline-none transition-colors hover:bg-[var(--gk-action-hover,#203d67)] focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)]"
            >
              <Plus size={15} strokeWidth={2} />
              <span>Create your first project</span>
            </Link>
          )}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--dash-empty-border,rgba(255,255,255,0.15))] bg-[var(--dash-empty-bg,rgba(255,255,255,0.025))] p-10 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--dash-control-bg,rgba(255,255,255,0.05))] text-[var(--gk-muted,#b8c0ce)]">
            <Search size={20} strokeWidth={1.75} />
          </div>
          <h2 className="text-base font-semibold text-[var(--gk-ink,#f1f4f9)]">No matching projects</h2>
          <p className="mt-1 mb-4 max-w-sm text-xs text-[var(--gk-muted,#b8c0ce)]">
            We couldn&apos;t find anything matching &ldquo;{query}&rdquo;. Check the spelling or try a different term.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="min-h-11 cursor-pointer rounded-lg border border-[var(--dash-card-border,rgba(255,255,255,0.1))] bg-[var(--dash-card-bg,#171c25)] px-4 text-xs font-medium text-[var(--gk-ink,#f1f4f9)] outline-none transition-colors hover:bg-[var(--dash-card-hover-bg,#1b222d)] focus-visible:ring-2 focus-visible:ring-[var(--gk-accent,#52a9ff)]"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  )
}
