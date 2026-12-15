'use client'

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Copy, Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { Modal } from '@/components/ui/Modal'
import { toast } from '@heroui/react/toast'
import type { ApiKey, Project, ProjectOrigin } from '@/lib/types'
import s from './SettingsWorkspace.module.css'

interface SdkSettingsSectionProps {
  projectId: string
  project: Project
  onProjectUpdate: (p: Project) => void
}

function buildAuthConfig(type: string, value: string) {
  if (!value) return {}
  if (type === 'cookie') return { type: 'cookie', cookie_name: value }
  if (type === 'localStorage') return { type: 'localStorage', local_storage_key: value }
  return { type: 'dom-selector', selector: value }
}

function readAuthConfig(project: Project) {
  const cfg = (project.auth_detection_config || {}) as Record<string, unknown>
  const type = (cfg.type as string) || 'cookie'
  const value =
    (cfg.cookie_name as string) ||
    (cfg.local_storage_key as string) ||
    (cfg.selector as string) ||
    ''
  return { type, value }
}

export function SdkSettingsSection({
  projectId,
  project,
  onProjectUpdate,
}: SdkSettingsSectionProps) {
  const initialAuth = useMemo(() => readAuthConfig(project), [project])

  const [authType, setAuthType] = useState(initialAuth.type)
  const [authValue, setAuthValue] = useState(initialAuth.value)
  const [authBaseline, setAuthBaseline] = useState(() =>
    JSON.stringify(buildAuthConfig(initialAuth.type, initialAuth.value))
  )
  const [savingAuth, setSavingAuth] = useState(false)

  const [keys, setKeys] = useState<ApiKey[]>([])
  const [keysLoading, setKeysLoading] = useState(true)
  const [keysError, setKeysError] = useState<string | null>(null)
  const [newKeyType, setNewKeyType] = useState('publishable')
  const [newKeyLabel, setNewKeyLabel] = useState('')
  const [creatingKey, setCreatingKey] = useState(false)
  const [fullKey, setFullKey] = useState<string | null>(null)
  const [showKeyModal, setShowKeyModal] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [confirmKeyId, setConfirmKeyId] = useState<string | null>(null)

  const [origins, setOrigins] = useState<ProjectOrigin[]>([])
  const [originsLoading, setOriginsLoading] = useState(true)
  const [originsError, setOriginsError] = useState<string | null>(null)
  const [newOrigin, setNewOrigin] = useState('')
  const [newEnv, setNewEnv] = useState('development')
  const [addingOrigin, setAddingOrigin] = useState(false)
  const [confirmOriginId, setConfirmOriginId] = useState<string | null>(null)

  const loadKeys = useCallback(async () => {
    setKeysLoading(true)
    setKeysError(null)
    try {
      setKeys(await api.keys.list(projectId))
    } catch (err) {
      setKeysError(err instanceof Error ? err.message : 'Could not load API keys.')
    } finally {
      setKeysLoading(false)
    }
  }, [projectId])

  const loadOrigins = useCallback(async () => {
    setOriginsLoading(true)
    setOriginsError(null)
    try {
      setOrigins(await api.origins.list(projectId))
    } catch (err) {
      setOriginsError(err instanceof Error ? err.message : 'Could not load allowed origins.')
    } finally {
      setOriginsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void loadKeys()
    void loadOrigins()
  }, [loadKeys, loadOrigins])

  const authConfigJson = useMemo(
    () => buildAuthConfig(authType, authValue),
    [authType, authValue]
  )
  const authDirty = JSON.stringify(authConfigJson) !== authBaseline

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000)
    } catch {
      /* clipboard access denied */
    }
  }

  const handleSaveAuth = async () => {
    if (!authDirty) return
    setSavingAuth(true)
    try {
      const updated = await api.projects.patch(projectId, {
        auth_detection_config: authConfigJson,
      })
      onProjectUpdate(updated)
      setAuthBaseline(JSON.stringify(authConfigJson))
      toast.success('Sign-in detection saved.')
    } catch (err: unknown) {
      toast.danger(err instanceof Error ? err.message : 'Could not save sign-in detection.')
    } finally {
      setSavingAuth(false)
    }
  }

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault()
    setCreatingKey(true)
    try {
      const { key, full_key } = await api.keys.create(projectId, {
        key_type: newKeyType,
        label: newKeyLabel || undefined,
      })
      setKeys((prev) => [key, ...prev])
      setFullKey(full_key)
      setShowKeyModal(true)
      setNewKeyLabel('')
      toast.success('API key generated.')
    } catch (err: unknown) {
      toast.danger(err instanceof Error ? err.message : 'Could not generate key.')
    } finally {
      setCreatingKey(false)
    }
  }

  const handleRevoke = async (keyId: string) => {
    if (confirmKeyId !== keyId) {
      setConfirmKeyId(keyId)
      window.setTimeout(() => setConfirmKeyId((curr) => (curr === keyId ? null : curr)), 3000)
      return
    }
    setConfirmKeyId(null)
    try {
      await api.keys.revoke(projectId, keyId)
      setKeys((prev) => prev.filter((k) => k.id !== keyId))
      toast.success('API key revoked.')
    } catch (err: unknown) {
      toast.danger(err instanceof Error ? err.message : 'Could not revoke key.')
    }
  }

  const handleAddOrigin = async (e: FormEvent) => {
    e.preventDefault()
    if (!newOrigin) return
    setAddingOrigin(true)
    try {
      const origin = await api.origins.create(projectId, {
        origin: newOrigin,
        environment: newEnv,
      })
      setOrigins((prev) => [...prev, origin])
      setNewOrigin('')
      toast.success('Origin registered.')
    } catch (err: unknown) {
      toast.danger(err instanceof Error ? err.message : 'Could not register origin.')
    } finally {
      setAddingOrigin(false)
    }
  }

  const handleDeleteOrigin = async (id: string) => {
    if (confirmOriginId !== id) {
      setConfirmOriginId(id)
      window.setTimeout(() => setConfirmOriginId((curr) => (curr === id ? null : curr)), 3000)
      return
    }
    setConfirmOriginId(null)
    try {
      await api.origins.delete(projectId, id)
      setOrigins((prev) => prev.filter((o) => o.id !== id))
      toast.success('Origin removed.')
    } catch (err: unknown) {
      toast.danger(err instanceof Error ? err.message : 'Could not delete origin.')
    }
  }

  const activeKeys = keys.filter((k) => !k.revoked_at)

  return (
    <section aria-labelledby="sdk-settings-heading">
      <header className={s.sectionHeader}>
        <div>
          <h2 id="sdk-settings-heading" className={s.sectionTitle}>
            SDK configuration
          </h2>
          <p className={s.sectionDesc}>
            Connect your site to GuideKit: runtime environment, sign-in detection, API keys,
            and the origins allowed to load the widget.
          </p>
        </div>
      </header>

      {/* Runtime */}
      <div className={s.group}>
        <div className={s.groupHeader}>
          <div>
            <h3 className={s.groupTitle}>Runtime</h3>
            <p className={s.groupDesc}>
              Where this project runs and how GuideKit recognises a signed-in visitor.
            </p>
          </div>
          <span className={`${s.badge} ${project.environment === 'production' ? s.badgeAccent : ''}`}>
            {project.environment || 'development'}
          </span>
        </div>

        <div className={s.grid2}>
          <div className={s.field}>
            <span className={s.label}>Project slug</span>
            <code className={s.code}>{project.slug}</code>
            <p className={s.hint}>Used as the project key in SDK calls and widget snippets.</p>
          </div>

          <form
            className={s.stack}
            onSubmit={(e) => {
              e.preventDefault()
              void handleSaveAuth()
            }}
          >
            <div className={s.field}>
              <label htmlFor="auth-detection-type" className={s.label}>
                Sign-in detection
              </label>
              <select
                id="auth-detection-type"
                className={s.select}
                value={authType}
                onChange={(e) => setAuthType(e.target.value)}
              >
                <option value="cookie">Cookie</option>
                <option value="localStorage">localStorage</option>
                <option value="dom-selector">DOM selector</option>
              </select>
            </div>

            <div className={s.field}>
              <label htmlFor="auth-detection-value" className={s.label}>
                {authType === 'cookie'
                  ? 'Cookie name'
                  : authType === 'localStorage'
                    ? 'Storage key'
                    : 'CSS selector'}
              </label>
              <input
                id="auth-detection-value"
                className={s.input}
                value={authValue}
                onChange={(e) => setAuthValue(e.target.value)}
                placeholder={
                  authType === 'cookie'
                    ? 'e.g. session_id'
                    : authType === 'localStorage'
                      ? 'e.g. app_user_id'
                      : 'e.g. [data-logged-in]'
                }
              />
            </div>

            <div className={s.chipAddRow}>
              <code className={s.code} title={JSON.stringify(authConfigJson)}>
                {JSON.stringify(authConfigJson)}
              </code>
              <button type="submit" className={s.buttonSecondary} disabled={savingAuth || !authDirty}>
                {savingAuth ? 'Saving…' : 'Save detection'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* API keys */}
      <div className={s.group}>
        <div className={s.groupHeader}>
          <div>
            <h3 className={s.groupTitle}>API keys</h3>
            <p className={s.groupDesc}>
              Publishable keys authenticate the browser SDK. Secret keys authorize backend
              publishing.
            </p>
          </div>
          <span className={s.badge}>{activeKeys.length} active</span>
        </div>

        <form
          onSubmit={handleCreateKey}
          className={`${s.inlineForm} ${s.inlineFormKeys}`}
        >
          <div className={s.field}>
            <label htmlFor="new-key-type" className={s.label}>
              Key type
            </label>
            <select
              id="new-key-type"
              className={s.select}
              value={newKeyType}
              onChange={(e) => setNewKeyType(e.target.value)}
            >
              <option value="publishable">Publishable</option>
              <option value="secret">Secret</option>
            </select>
          </div>

          <div className={s.field}>
            <label htmlFor="new-key-label" className={s.label}>
              Label <span aria-hidden="true">(optional)</span>
            </label>
            <input
              id="new-key-label"
              className={s.input}
              value={newKeyLabel}
              onChange={(e) => setNewKeyLabel(e.target.value)}
              placeholder="e.g. Web production"
            />
          </div>

          <button type="submit" className={s.buttonPrimary} disabled={creatingKey}>
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            {creatingKey ? 'Generating…' : 'Generate key'}
          </button>
        </form>

        {keysError ? (
          <div className={s.errorState} role="alert">
            <span>{keysError}</span>
            <button type="button" className={s.buttonSecondary} onClick={() => void loadKeys()}>
              Retry
            </button>
          </div>
        ) : keysLoading ? (
          <div className={s.list} aria-label="Loading API keys" aria-busy="true">
            <div className={s.skeletonRow} />
            <div className={s.skeletonRow} />
          </div>
        ) : activeKeys.length === 0 ? (
          <div className={s.emptyState}>
            <p className={s.emptyTitle}>No API keys yet</p>
            <p className={s.emptyText}>
              Generate a publishable key above to connect the browser SDK.
            </p>
          </div>
        ) : (
          <div className={s.list}>
            {activeKeys.map((key) => (
              <div key={key.id} className={s.listRow}>
                <div className={s.listMain}>
                  <span className={s.badge}>{key.key_type}</span>
                  <code className={s.code}>{key.key_prefix}…</code>
                  {key.label ? <span className={s.listTitle}>{key.label}</span> : null}
                </div>

                <div className={s.listActions}>
                  <span className={s.listMeta}>
                    {new Date(key.created_at).toLocaleDateString()}
                  </span>
                  {key.key_plain ? (
                    <button
                      type="button"
                      onClick={() => void handleCopy(key.id, key.key_plain!)}
                      aria-label="Copy API key"
                      title="Copy API key"
                      className={s.iconButton}
                    >
                      {copiedId === key.id ? (
                        <Check size={15} className="text-[var(--success)]" aria-hidden="true" />
                      ) : (
                        <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void handleRevoke(key.id)}
                    aria-label={confirmKeyId === key.id ? 'Confirm revoke API key' : 'Revoke API key'}
                    title={confirmKeyId === key.id ? 'Click again to confirm revoke' : 'Revoke API key'}
                    className={`${s.iconButton} ${confirmKeyId === key.id ? s.buttonDanger : s.iconButtonDanger}`}
                  >
                    {confirmKeyId === key.id ? (
                      <span className={s.confirmText}>Confirm</span>
                    ) : (
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Allowed origins */}
      <div className={s.group}>
        <div className={s.groupHeader}>
          <div>
            <h3 className={s.groupTitle}>Allowed origins</h3>
            <p className={s.groupDesc}>
              Domains authorized to load your tours and chat widget. Unregistered origins are
              rejected.
            </p>
          </div>
          <span className={s.badge}>{origins.length} registered</span>
        </div>

        <form
          onSubmit={handleAddOrigin}
          className={`${s.inlineForm} ${s.inlineFormOrigins}`}
        >
          <div className={s.field}>
            <label htmlFor="new-origin-url" className={s.label}>
              Origin URL
            </label>
            <input
              id="new-origin-url"
              className={s.input}
              value={newOrigin}
              onChange={(e) => setNewOrigin(e.target.value)}
              placeholder="https://app.yourproduct.com"
              type="url"
              required
            />
          </div>

          <div className={s.field}>
            <label htmlFor="new-origin-env" className={s.label}>
              Environment
            </label>
            <select
              id="new-origin-env"
              className={s.select}
              value={newEnv}
              onChange={(e) => setNewEnv(e.target.value)}
            >
              <option value="development">Development</option>
              <option value="staging">Staging</option>
              <option value="production">Production</option>
            </select>
          </div>

          <button type="submit" className={s.buttonPrimary} disabled={addingOrigin}>
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            {addingOrigin ? 'Registering…' : 'Add Origin'}
          </button>
        </form>

        {originsError ? (
          <div className={s.errorState} role="alert">
            <span>{originsError}</span>
            <button type="button" className={s.buttonSecondary} onClick={() => void loadOrigins()}>
              Retry
            </button>
          </div>
        ) : originsLoading ? (
          <div className={s.list} aria-label="Loading allowed origins" aria-busy="true">
            <div className={s.skeletonRow} />
            <div className={s.skeletonRow} />
          </div>
        ) : origins.length === 0 ? (
          <div className={s.emptyState}>
            <p className={s.emptyTitle}>No origins registered</p>
            <p className={s.emptyText}>
              Add your local or production URL above before loading the widget.
            </p>
          </div>
        ) : (
          <div className={s.list}>
            {origins.map((origin) => (
              <div key={origin.id} className={s.listRow}>
                <div className={s.listMain}>
                  <span className={s.badge}>{origin.environment}</span>
                  <code className={s.code}>{origin.origin}</code>
                </div>

                <div className={s.listActions}>
                  <button
                    type="button"
                    onClick={() => void handleDeleteOrigin(origin.id)}
                    aria-label={confirmOriginId === origin.id ? 'Confirm remove origin' : 'Remove origin'}
                    title={confirmOriginId === origin.id ? 'Click again to confirm removal' : 'Remove origin'}
                    className={`${s.iconButton} ${confirmOriginId === origin.id ? s.buttonDanger : s.iconButtonDanger}`}
                  >
                    {confirmOriginId === origin.id ? (
                      <span className={s.confirmText}>Confirm</span>
                    ) : (
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={showKeyModal}
        onClose={() => {
          setShowKeyModal(false)
          setFullKey(null)
        }}
        title="API key created"
      >
        <div className={s.stack}>
          <div className={s.callout}>
            <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
            <span>This is the only time the full key is shown. Copy and store it securely.</span>
          </div>

          <div className={s.inviteResult}>
            <code className={s.code}>{fullKey}</code>
            {fullKey ? (
              <button
                type="button"
                onClick={() => void handleCopy('modal-key', fullKey)}
                aria-label="Copy generated API key"
                className={s.iconButton}
              >
                {copiedId === 'modal-key' ? (
                  <Check size={15} className="text-[var(--success)]" aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowKeyModal(false)
              setFullKey(null)
            }}
            className={s.buttonPrimary}
          >
            Done
          </button>
        </div>
      </Modal>
    </section>
  )
}
