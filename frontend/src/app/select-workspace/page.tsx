'use client'

import '@fontsource-variable/schibsted-grotesk'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Skeleton } from '@heroui/react/skeleton'
import { AlertCircle, ArrowRight, Building2, Check, Loader2, LogOut, Search } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { loginUrl, onboardingUrl, safeReturnTo } from '@/lib/auth'
import {
  getValidStoredWorkspaceId,
  storeWorkspaceId,
} from '@/lib/workspaceStorage'
import type { Organization } from '@/lib/types'
import styles from './WorkspaceSelection.module.css'

function WorkspaceSelectionFallback() {
  return (
    <main className={styles.page} aria-busy="true" aria-label="Loading workspaces">
      <section className={styles.panel}>
        <div className={styles.header}>
          <div>
            <Skeleton className={styles.loadingBrand} />
            <Skeleton className={styles.loadingTitle} />
          </div>
        </div>
        <Skeleton className={styles.loadingSearch} />
        <div className={styles.workspaceScrollArea} data-testid="workspace-scroll-area">
          <div className={styles.workspaceList}>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="py-1.5">
                <Skeleton className={styles.loadingWorkspace} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

function WorkspaceSelection() {
  const {
    status,
    organizations,
    error,
    retry,
    logout,
    isAuthenticated,
  } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const returnTo = safeReturnTo(searchParams.get('return_to'))
  const [lastUsedId, setLastUsedId] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    setLastUsedId(getValidStoredWorkspaceId(organizations))
  }, [organizations])

  useEffect(() => {
    if (status === 'initializing' || status === 'provisioning' || status === 'redirecting_to_google') return
    if (status === 'error') return
    if (status === 'onboarding_required') {
      router.replace(onboardingUrl(returnTo))
      return
    }
    if (!isAuthenticated || status === 'unauthenticated') {
      router.replace(loginUrl(returnTo))
      return
    }
    if (organizations.length === 1) {
      storeWorkspaceId(organizations[0].id)
      router.replace(returnTo)
    }
  }, [isAuthenticated, organizations, returnTo, router, status])

  const filteredOrganizations = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return organizations
    return organizations.filter((organization) => (
      organization.name.toLowerCase().includes(normalized)
      || organization.slug.toLowerCase().includes(normalized)
    ))
  }, [organizations, query])

  const chooseWorkspace = (organization: Organization) => {
    if (openingId) return
    setOpeningId(organization.id)
    storeWorkspaceId(organization.id)
    router.replace(returnTo)
  }

  const loading = status === 'initializing'
    || status === 'provisioning'
    || status === 'redirecting_to_google'
    || (isAuthenticated && organizations.length === 1 && status !== 'error')

  if (loading) return <WorkspaceSelectionFallback />

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="workspace-title">
        <div className={styles.header}>
          <div>
            <p className={styles.brand}>GuideKit</p>
            <h1 id="workspace-title">Select workspace</h1>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            className={styles.signOutButton}
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>

        <label className={styles.searchField}>
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setQuery('')
            }}
            placeholder="Search workspaces"
            aria-label="Search workspaces"
          />
          {status !== 'error' ? (
            <span className={styles.resultCount} aria-live="polite">
              {filteredOrganizations.length}
            </span>
          ) : null}
        </label>

        <div className={styles.workspaceScrollArea} data-testid="workspace-scroll-area">
          {status === 'error' ? (
            <div role="alert" className={styles.alert}>
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
              <div>
                <p className={styles.alertTitle}>Workspaces could not be loaded</p>
                <p className={styles.alertText}>
                  {error ?? 'Check your connection and try again.'}
                </p>
                <div className={styles.alertActions}>
                  <button type="button" className={styles.retryButton} onClick={() => void retry()}>
                    Try again
                  </button>
                  <button type="button" className={styles.secondaryButton} onClick={() => void logout()}>
                    Use another account
                  </button>
                </div>
              </div>
            </div>
          ) : organizations.length === 0 ? (
            <div className={styles.emptyState}>
              <Building2 size={20} strokeWidth={1.75} aria-hidden="true" />
              <h2>No workspace is available</h2>
              <p>Refresh your account access or use another Google account.</p>
              <div className={styles.emptyActions}>
                <button type="button" className={styles.retryButton} onClick={() => void retry()}>
                  Refresh access
                </button>
                <button type="button" className={styles.secondaryButton} onClick={() => void logout()}>
                  Use another account
                </button>
              </div>
            </div>
          ) : filteredOrganizations.length === 0 ? (
            <div className={styles.emptyState}>
              <Search size={20} strokeWidth={1.75} aria-hidden="true" />
              <h2>No matching workspaces</h2>
              <p>Try a different workspace name or slug.</p>
              <button type="button" className={styles.secondaryButton} onClick={() => setQuery('')}>
                Clear search
              </button>
            </div>
          ) : (
            <ul className={styles.workspaceList} aria-label="Available workspaces">
              {filteredOrganizations.map((organization) => {
                const isLastUsed = lastUsedId === organization.id
                const isOpening = openingId === organization.id

                return (
                  <li key={organization.id}>
                    <button
                      type="button"
                      onClick={() => chooseWorkspace(organization)}
                      disabled={openingId !== null}
                      aria-label={`Open ${organization.name} workspace`}
                      data-last-used={isLastUsed ? 'true' : undefined}
                      data-opening={isOpening ? 'true' : undefined}
                      className={styles.workspaceButton}
                    >
                      <span className={styles.workspaceCopy}>
                        <span className={styles.workspaceName}>{organization.name}</span>
                        <span className={styles.workspaceSlug}>/{organization.slug}</span>
                      </span>
                      <span className={styles.workspaceMeta}>
                        {isLastUsed ? <span className={styles.lastUsedTag}>Recent</span> : null}
                        <span className={styles.workspaceAction} aria-hidden="true">
                          {isOpening ? (
                            <Loader2 size={16} strokeWidth={1.75} className="animate-spin" />
                          ) : isLastUsed ? (
                            <Check size={16} strokeWidth={2} />
                          ) : (
                            <ArrowRight size={16} strokeWidth={1.75} />
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  )
}

export default function SelectWorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSelectionFallback />}>
      <WorkspaceSelection />
    </Suspense>
  )
}
