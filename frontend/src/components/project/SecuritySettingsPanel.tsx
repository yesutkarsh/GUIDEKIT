'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from '@heroui/react/toast'
import { api } from '@/lib/api'
import type {
  Project,
  ProjectAccess,
  ProjectMember,
  ProjectPermissionInput,
  ProjectSecuritySettings,
} from '@/lib/types'
import s from './SettingsWorkspace.module.css'

const permissionFields: Array<{ key: keyof ProjectPermissionInput; label: string }> = [
  { key: 'can_view', label: 'View' },
  { key: 'can_edit', label: 'Edit' },
  { key: 'can_publish', label: 'Publish' },
  { key: 'can_manage_runtime', label: 'Runtime' },
  { key: 'can_manage_access', label: 'Access' },
  { key: 'can_delete', label: 'Delete' },
]

const viewer: ProjectPermissionInput = {
  can_view: true,
  can_edit: false,
  can_publish: false,
  can_manage_runtime: false,
  can_manage_access: false,
  can_delete: false,
}

const editor: ProjectPermissionInput = { ...viewer, can_edit: true }
const manager: ProjectPermissionInput = {
  can_view: true,
  can_edit: true,
  can_publish: true,
  can_manage_runtime: true,
  can_manage_access: true,
  can_delete: true,
}

const QUOTA_PRESETS = {
  strict: { description: '6/min · 60 visitor/day · 1k project/day' },
  balanced: { description: '12/min · 200 visitor/day · 5k project/day' },
  custom: { description: 'Set your own caps below' },
} as const

function accessPreset(member: ProjectMember): string {
  const value = member.capabilities
  if (permissionFields.every(({ key }) => value[key])) return 'Manager'
  if (
    value.can_view &&
    value.can_edit &&
    !value.can_publish &&
    !value.can_manage_runtime &&
    !value.can_manage_access &&
    !value.can_delete
  )
    return 'Editor'
  if (
    value.can_view &&
    !value.can_edit &&
    !value.can_publish &&
    !value.can_manage_runtime &&
    !value.can_manage_access &&
    !value.can_delete
  )
    return 'Viewer'
  return 'Custom'
}

function initialsFor(member: ProjectMember) {
  const source = member.display_name?.trim() || member.email
  return source.slice(0, 2).toUpperCase()
}

export function SecuritySettingsPanel({ project }: { project: Project }) {
  const [access, setAccess] = useState<ProjectAccess | null>(null)
  const [security, setSecurity] = useState<ProjectSecuritySettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingSecurity, setSavingSecurity] = useState(false)
  const [quotaPreset, setQuotaPreset] = useState<'strict' | 'balanced' | 'custom'>('strict')
  const [minuteLimit, setMinuteLimit] = useState(6)
  const [sessionLimit, setSessionLimit] = useState(60)
  const [projectLimit, setProjectLimit] = useState(1000)
  const [countryMode, setCountryMode] = useState<'worldwide' | 'allowlist'>('worldwide')
  const [countries, setCountries] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitePreset, setInvitePreset] = useState<'viewer' | 'editor' | 'manager'>('viewer')
  const [creatingInvite, setCreatingInvite] = useState(false)
  const [lastInviteUrl, setLastInviteUrl] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [accessResult, securityResult] = await Promise.all([
        api.access.get(project.id),
        api.security.get(project.id),
      ])
      setAccess(accessResult)
      setSecurity(securityResult)
      if (securityResult.quota_preset) setQuotaPreset(securityResult.quota_preset)
      if (securityResult.messages_per_minute) setMinuteLimit(securityResult.messages_per_minute)
      if (securityResult.messages_per_session_day)
        setSessionLimit(securityResult.messages_per_session_day)
      if (securityResult.messages_per_project_day)
        setProjectLimit(securityResult.messages_per_project_day)
      setCountryMode(securityResult.country_mode)
      setCountries(securityResult.allowed_countries.join(', '))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load project security.')
    } finally {
      setLoading(false)
    }
  }, [project.id])

  useEffect(() => {
    void load()
  }, [load])

  const capabilities = access?.current_user
  const canManageRuntime = Boolean(capabilities?.can_manage_runtime)
  const canManageAccess = Boolean(capabilities?.can_manage_access)
  const parsedCountries = useMemo(
    () =>
      countries
        .split(',')
        .map((country) => country.trim().toUpperCase())
        .filter(Boolean),
    [countries]
  )

  const chooseQuotaPreset = (preset: 'strict' | 'balanced' | 'custom') => {
    setQuotaPreset(preset)
    if (preset === 'strict') {
      setMinuteLimit(6)
      setSessionLimit(60)
      setProjectLimit(1000)
    } else if (preset === 'balanced') {
      setMinuteLimit(12)
      setSessionLimit(200)
      setProjectLimit(5000)
    }
  }

  const saveSecurity = async (event: FormEvent) => {
    event.preventDefault()
    setSavingSecurity(true)
    try {
      const updated = await api.security.update(project.id, {
        country_mode: countryMode,
        allowed_countries: countryMode === 'allowlist' ? parsedCountries : [],
        quota_preset: quotaPreset,
        messages_per_minute: minuteLimit,
        messages_per_session_day: sessionLimit,
        messages_per_project_day: projectLimit,
      })
      setSecurity(updated)
      toast.success('Runtime security saved.')
    } catch (caught) {
      toast.danger(caught instanceof Error ? caught.message : 'Unable to save runtime security.')
    } finally {
      setSavingSecurity(false)
    }
  }

  const updateMember = async (member: ProjectMember, key: keyof ProjectPermissionInput) => {
    const next: ProjectPermissionInput = {
      can_view: member.capabilities.can_view,
      can_edit: member.capabilities.can_edit,
      can_publish: member.capabilities.can_publish,
      can_manage_runtime: member.capabilities.can_manage_runtime,
      can_manage_access: member.capabilities.can_manage_access,
      can_delete: member.capabilities.can_delete,
      [key]: !member.capabilities[key],
    }
    if (key === 'can_view' && !next.can_view) {
      Object.keys(next).forEach((field) => {
        next[field as keyof ProjectPermissionInput] = false
      })
    } else if (key !== 'can_view' && next[key]) {
      next.can_view = true
    }
    try {
      const updated = await api.access.updateMember(project.id, member.developer_id, next)
      setAccess((current) =>
        current
          ? {
            ...current,
            members: current.members.map((item) =>
              item.developer_id === updated.developer_id ? updated : item
            ),
          }
          : current
      )
      toast.success('Project access updated.')
    } catch (caught) {
      toast.danger(caught instanceof Error ? caught.message : 'Unable to update access.')
    }
  }

  const createInvite = async (event: FormEvent) => {
    event.preventDefault()
    if (!inviteEmail.trim()) return
    setCreatingInvite(true)
    try {
      const permissions =
        invitePreset === 'manager' ? manager : invitePreset === 'editor' ? editor : viewer
      const invite = await api.invitations.create(project.org_id, {
        email: inviteEmail.trim(),
        project_id: project.id,
        permissions,
      })
      setLastInviteUrl(invite.invite_url || '')
      setInviteEmail('')
      toast.success('Invitation link created.')
    } catch (caught) {
      toast.danger(caught instanceof Error ? caught.message : 'Unable to create invitation.')
    } finally {
      setCreatingInvite(false)
    }
  }

  if (loading) {
    return (
      <section aria-label="Loading security settings" aria-busy="true">
        <div className={s.group}>
          <div className={s.skeletonRow} style={{ minHeight: 88 }} />
          <div className={s.list}>
            <div className={s.skeletonRow} />
            <div className={s.skeletonRow} />
          </div>
        </div>
      </section>
    )
  }

  if (error || !access) {
    return (
      <div className={s.errorState} role="alert">
        <span>{error || 'Project security is unavailable.'}</span>
        <button type="button" className={s.buttonSecondary} onClick={() => void load()}>
          Retry loading
        </button>
      </div>
    )
  }

  return (
    <div>
      <form onSubmit={saveSecurity}>
        <div className={s.group}>
          <div className={s.groupHeader}>
            <div>
              <h3 className={s.groupTitle}>Runtime protection</h3>
              <p className={s.groupDesc}>
                Traffic budget and countries allowed to start browser sessions. Publishing
                stays blocked until this is saved.
              </p>
            </div>
            <span className={`${s.badge} ${security?.configured ? s.badgeSuccess : s.badgeWarning}`}>
              <span className={s.dot} aria-hidden="true" />
              {security?.configured ? 'Configured' : 'Required'}
            </span>
          </div>

          <fieldset
            className={s.stack}
            style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
            disabled={!canManageRuntime || savingSecurity}
          >
            <legend className={s.legend}>Traffic limits</legend>
            <div className={s.presetGrid}>
              {(['strict', 'balanced', 'custom'] as const).map((preset) => (
                <label
                  key={preset}
                  className={`${s.preset} ${quotaPreset === preset ? s.presetActive : ''}`}
                >
                  <input
                    type="radio"
                    name="quota-preset"
                    value={preset}
                    checked={quotaPreset === preset}
                    onChange={() => chooseQuotaPreset(preset)}
                    className={s.presetRadio}
                  />
                  <span className={s.presetTitle}>{preset}</span>
                  <span className={s.presetDesc}>{QUOTA_PRESETS[preset].description}</span>
                </label>
              ))}
            </div>

            <div className={s.grid3}>
              <label className={s.field}>
                <span className={s.label}>Per minute</span>
                <input
                  className={s.input}
                  type="number"
                  min={1}
                  max={30}
                  value={minuteLimit}
                  onChange={(event) => setMinuteLimit(Number(event.target.value))}
                  readOnly={quotaPreset !== 'custom'}
                />
              </label>
              <label className={s.field}>
                <span className={s.label}>Per visitor / day</span>
                <input
                  className={s.input}
                  type="number"
                  min={10}
                  max={1000}
                  value={sessionLimit}
                  onChange={(event) => setSessionLimit(Number(event.target.value))}
                  readOnly={quotaPreset !== 'custom'}
                />
              </label>
              <label className={s.field}>
                <span className={s.label}>Per project / day</span>
                <input
                  className={s.input}
                  type="number"
                  min={100}
                  max={50000}
                  value={projectLimit}
                  onChange={(event) => setProjectLimit(Number(event.target.value))}
                  readOnly={quotaPreset !== 'custom'}
                />
              </label>
            </div>
          </fieldset>

          <fieldset
            className={s.stack}
            style={{ border: 0, margin: '24px 0 0', padding: 0, minWidth: 0 }}
            disabled={!canManageRuntime || savingSecurity}
          >
            <legend className={s.legend}>Country access</legend>
            <div className={s.grid2}>
              <div className={s.field}>
                <label htmlFor="country-mode" className={s.label}>
                  Scope
                </label>
                <select
                  id="country-mode"
                  className={s.select}
                  value={countryMode}
                  onChange={(event) =>
                    setCountryMode(event.target.value as 'worldwide' | 'allowlist')
                  }
                >
                  <option value="worldwide">Worldwide</option>
                  <option value="allowlist">Selected countries</option>
                </select>
              </div>
              <div className={s.field}>
                <label htmlFor="country-codes" className={s.label}>
                  Allowed countries
                </label>
                <input
                  id="country-codes"
                  className={s.input}
                  value={countries}
                  onChange={(event) => setCountries(event.target.value)}
                  disabled={countryMode === 'worldwide'}
                  placeholder="IN, US, GB"
                />
              </div>
            </div>
            <p className={s.hint}>
              Two-letter ISO codes separated by commas. Unknown locations are denied when an
              allowlist is active.
            </p>
          </fieldset>

          {canManageRuntime ? (
            <div className={s.formActions}>
              <button type="submit" className={s.buttonPrimary} disabled={savingSecurity}>
                {savingSecurity ? 'Saving…' : 'Save protection'}
              </button>
            </div>
          ) : null}
        </div>
      </form>

      <section className={s.group}>
        <div className={s.groupHeader}>
          <div>
            <h3 className={s.groupTitle}>Project access</h3>
            <p className={s.groupDesc}>
              Workspace membership does not grant project access. The owner always keeps every
              permission.
            </p>
          </div>
          <span className={s.badge}>{access.members.length} members</span>
        </div>

        <div className={s.memberList}>
          {access.members.map((member) => {
            const isOwner = member.capabilities.is_workspace_owner
            return (
              <article key={member.developer_id} className={s.member}>
                <div className={s.memberHead}>
                  <span className={s.avatar} aria-hidden="true">
                    {initialsFor(member)}
                  </span>
                  <div className={s.memberWho}>
                    <span className={s.memberName}>{member.display_name || member.email}</span>
                    <span className={s.memberEmail}>{member.email}</span>
                  </div>
                  <div className={s.memberBadges}>
                    <span className={`${s.badge} ${isOwner ? s.badgeAccent : ''}`}>
                      {isOwner ? 'Owner' : accessPreset(member)}
                    </span>
                  </div>
                </div>

                <div className={s.permissionGrid}>
                  {permissionFields.map((field) => (
                    <label key={field.key} className={s.permission}>
                      <input
                        aria-label={`${field.label} access for ${member.email}`}
                        type="checkbox"
                        className={s.permissionInput}
                        checked={Boolean(member.capabilities[field.key])}
                        disabled={!canManageAccess || isOwner}
                        onChange={() => void updateMember(member, field.key)}
                      />
                      {field.label}
                    </label>
                  ))}
                </div>
              </article>
            )
          })}
        </div>

        {access.members.length === 0 ? (
          <div className={s.emptyState}>
            <p className={s.emptyTitle}>No project members yet</p>
            <p className={s.emptyText}>Invite a teammate below to give them access.</p>
          </div>
        ) : null}
      </section>

      {canManageAccess ? (
        <section className={s.group}>
          <div className={s.groupHeader}>
            <div>
              <h3 className={s.groupTitle}>Invite a member</h3>
              <p className={s.groupDesc}>
                Creates a one-time link bound to a verified email. It expires after seven days.
              </p>
            </div>
          </div>

          <form
            className={`${s.inlineForm} ${s.inlineFormOrigins}`}
            onSubmit={createInvite}
          >
            <div className={s.field}>
              <label htmlFor="invite-email" className={s.label}>
                Invitee email
              </label>
              <input
                id="invite-email"
                className={s.input}
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="teammate@example.com"
              />
            </div>
            <div className={s.field}>
              <label htmlFor="invite-preset" className={s.label}>
                Access
              </label>
              <select
                id="invite-preset"
                className={s.select}
                value={invitePreset}
                onChange={(event) =>
                  setInvitePreset(event.target.value as 'viewer' | 'editor' | 'manager')
                }
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <button className={s.buttonPrimary} type="submit" disabled={creatingInvite}>
              {creatingInvite ? 'Creating…' : 'Create link'}
            </button>
          </form>

          {lastInviteUrl ? (
            <div className={s.inviteResult}>
              <code className={s.code}>{lastInviteUrl}</code>
              <button
                type="button"
                className={s.buttonSecondary}
                onClick={async () => {
                  await navigator.clipboard.writeText(lastInviteUrl)
                  toast.success('Invitation link copied.')
                }}
              >
                Copy link
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
