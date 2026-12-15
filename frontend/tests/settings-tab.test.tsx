import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsTab } from '@/components/project/SettingsTab'
import type { Project } from '@/lib/types'

const mocks = vi.hoisted(() => ({
  listKeys: vi.fn(),
  createKey: vi.fn(),
  revokeKey: vi.fn(),
  listOrigins: vi.fn(),
  createOrigin: vi.fn(),
  deleteOrigin: vi.fn(),
  patchProject: vi.fn(),
  getAccess: vi.fn(),
  getSecurity: vi.fn(),
  toastSuccess: vi.fn(),
  toastDanger: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    keys: {
      list: mocks.listKeys,
      create: mocks.createKey,
      revoke: mocks.revokeKey,
    },
    origins: {
      list: mocks.listOrigins,
      create: mocks.createOrigin,
      delete: mocks.deleteOrigin,
    },
    projects: {
      patch: mocks.patchProject,
    },
    access: {
      get: mocks.getAccess,
      updateMember: vi.fn(),
    },
    security: {
      get: mocks.getSecurity,
      update: vi.fn(),
    },
    invitations: {
      create: vi.fn(),
    },
  },
}))

vi.mock('@heroui/react/toast', () => ({
  toast: {
    success: mocks.toastSuccess,
    danger: mocks.toastDanger,
  },
}))

const project: Project = {
  id: 'proj-1',
  org_id: 'org-1',
  name: 'Taxi Sanchalak',
  slug: 'taxi-sanchalak',
  framework: 'sveltekit',
  default_locale: 'en',
  supported_locales: ['en', 'hi'],
  auth_detection_config: { type: 'cookie', cookie_name: 'sid' },
  chat_settings: {},
  environment: 'development',
  background_id: 'untitled-blend',
  created_at: '2026-11-10T00:00:00Z',
  updated_at: '2026-11-10T00:00:00Z',
  archived_at: null,
}

describe('SettingsTab', () => {
  beforeEach(() => {
    mocks.listKeys.mockReset().mockResolvedValue([
      {
        id: 'key-1',
        project_id: 'proj-1',
        key_type: 'publishable',
        key_prefix: 'gk_pub_1234',
        label: 'Web SDK',
        created_at: '2026-11-10T00:00:00Z',
        revoked_at: null,
      },
    ])
    mocks.createKey.mockReset()
    mocks.revokeKey.mockReset().mockResolvedValue(undefined)
    mocks.listOrigins.mockReset().mockResolvedValue([
      {
        id: 'orig-1',
        project_id: 'proj-1',
        origin: 'http://localhost:3000',
        environment: 'development',
        created_at: '2026-11-10T00:00:00Z',
      },
    ])
    mocks.createOrigin.mockReset().mockResolvedValue({
      id: 'orig-2',
      project_id: 'proj-1',
      origin: 'https://app.example.com',
      environment: 'production',
      created_at: '2026-11-10T00:00:00Z',
    })
    mocks.deleteOrigin.mockReset().mockResolvedValue(undefined)
    mocks.patchProject.mockReset().mockResolvedValue(project)
    mocks.getAccess.mockReset().mockResolvedValue({
      current_user: {
        can_view: true,
        can_edit: true,
        can_publish: true,
        can_manage_runtime: true,
        can_manage_access: true,
        can_delete: true,
        is_workspace_owner: true,
      },
      members: [],
    })
    mocks.getSecurity.mockReset().mockResolvedValue({
      country_mode: 'worldwide',
      allowed_countries: [],
      quota_preset: 'strict',
      messages_per_minute: 6,
      messages_per_session_day: 60,
      messages_per_project_day: 1000,
      configured: true,
      configured_at: '2026-11-10T00:00:00Z',
    })
    mocks.toastSuccess.mockReset()
    mocks.toastDanger.mockReset()
  })

  afterEach(cleanup)

  it('renders unified settings sections and supports two-step revoke and origin addition', async () => {
    render(
      <SettingsTab
        projectId="proj-1"
        project={project}
        onProjectUpdate={vi.fn()}
      />
    )

    expect(screen.getByRole('heading', { name: /Chatbot Appearance/i })).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: /SDK & keys/i }))
    expect(screen.getByRole('heading', { name: 'SDK configuration' })).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: /Security & access/i }))
    expect(screen.getByRole('heading', { name: 'Security & access' })).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: /SDK & keys/i }))
    expect(await screen.findByText(/gk_pub_1234/)).toBeDefined()
    expect(await screen.findByText('http://localhost:3000')).toBeDefined()

    // Two-step revoke prevents accidental deletion on first click
    fireEvent.click(screen.getByRole('button', { name: 'Revoke API key' }))
    expect(mocks.revokeKey).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke API key' }))
    await waitFor(() => expect(mocks.revokeKey).toHaveBeenCalledWith('proj-1', 'key-1'))

    // Add origin
    fireEvent.change(screen.getByLabelText('Origin URL'), {
      target: { value: 'https://app.example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add Origin' }))
    await waitFor(() =>
      expect(mocks.createOrigin).toHaveBeenCalledWith('proj-1', {
        origin: 'https://app.example.com',
        environment: 'development',
      })
    )
    expect(await screen.findByText('https://app.example.com')).toBeDefined()
  })
})
