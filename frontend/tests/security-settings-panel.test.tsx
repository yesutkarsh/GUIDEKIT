import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SecuritySettingsPanel } from '@/components/project/SecuritySettingsPanel'
import type { Project } from '@/lib/types'

const mocks = vi.hoisted(() => ({
  getAccess: vi.fn(),
  getSecurity: vi.fn(),
  updateSecurity: vi.fn(),
  updateMember: vi.fn(),
  createInvitation: vi.fn(),
  toastSuccess: vi.fn(),
  toastDanger: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    access: { get: mocks.getAccess, updateMember: mocks.updateMember },
    security: { get: mocks.getSecurity, update: mocks.updateSecurity },
    invitations: { create: mocks.createInvitation },
  },
}))

vi.mock('@heroui/react/toast', () => ({
  toast: { success: mocks.toastSuccess, danger: mocks.toastDanger },
}))

const project = {
  id: 'project-1',
  org_id: 'org-1',
  name: 'GuideKit',
  slug: 'guidekit',
} as Project

const ownerCapabilities = {
  can_view: true,
  can_edit: true,
  can_publish: true,
  can_manage_runtime: true,
  can_manage_access: true,
  can_delete: true,
  is_workspace_owner: true,
}

const securitySettings = {
  country_mode: 'worldwide' as const,
  allowed_countries: [],
  quota_preset: null,
  messages_per_minute: null,
  messages_per_session_day: null,
  messages_per_project_day: null,
  configured: false,
  configured_at: null,
}

describe('SecuritySettingsPanel', () => {
  beforeEach(() => {
    mocks.getAccess.mockReset().mockResolvedValue({
      current_user: ownerCapabilities,
      members: [{
        developer_id: 'dev-1',
        email: 'owner@example.com',
        display_name: 'Owner',
        workspace_role: 'owner',
        capabilities: ownerCapabilities,
      }],
    })
    mocks.getSecurity.mockReset().mockResolvedValue(securitySettings)
    mocks.updateSecurity.mockReset().mockImplementation(async (_id, value) => ({
      ...value,
      configured: true,
      configured_at: '2026-11-22T00:00:00Z',
    }))
    mocks.createInvitation.mockReset().mockResolvedValue({ invite_url: 'https://app.example/invite/accept#token' })
    mocks.toastSuccess.mockReset()
    mocks.toastDanger.mockReset()
  })

  afterEach(cleanup)

  it('renders stable loading and then the owner security controls', async () => {
    render(<SecuritySettingsPanel project={project} />)

    expect(screen.getByLabelText('Loading security settings').getAttribute('aria-busy')).toBe('true')
    expect(await screen.findByRole('heading', { name: 'Runtime protection' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Project access' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Invite a member' })).toBeDefined()
    expect(screen.getByLabelText('Delete access for owner@example.com').hasAttribute('disabled')).toBe(true)
  })

  it('saves a strict quota and creates an email-bound invitation', async () => {
    render(<SecuritySettingsPanel project={project} />)
    await screen.findByRole('heading', { name: 'Runtime protection' })

    fireEvent.click(screen.getByRole('button', { name: 'Save protection' }))
    await waitFor(() => expect(mocks.updateSecurity).toHaveBeenCalledWith('project-1', expect.objectContaining({
      quota_preset: 'strict',
      messages_per_minute: 6,
    })))

    fireEvent.change(screen.getByLabelText('Invitee email'), { target: { value: 'member@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }))
    await waitFor(() => expect(mocks.createInvitation).toHaveBeenCalledWith('org-1', expect.objectContaining({
      email: 'member@example.com',
      project_id: 'project-1',
    })))
    expect(await screen.findByText('https://app.example/invite/accept#token')).toBeDefined()
  })

  it('shows a recoverable error when security data cannot load', async () => {
    mocks.getSecurity.mockRejectedValueOnce(new Error('Security service unavailable.'))
    render(<SecuritySettingsPanel project={project} />)

    expect((await screen.findByRole('alert')).textContent).toContain('Security service unavailable.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    expect(await screen.findByRole('heading', { name: 'Runtime protection' })).toBeDefined()
  })
})
