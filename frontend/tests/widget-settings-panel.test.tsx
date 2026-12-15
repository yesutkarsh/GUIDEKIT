import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WidgetSettingsPanel } from '@/components/project/WidgetSettingsPanel'
import type { Project } from '@/lib/types'

const mocks = vi.hoisted(() => ({
  patchProject: vi.fn(),
  toastSuccess: vi.fn(),
  toastDanger: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    projects: {
      patch: mocks.patchProject,
    },
  },
}))

vi.mock('@heroui/react/toast', () => ({
  toast: {
    success: mocks.toastSuccess,
    danger: mocks.toastDanger,
  },
}))

const baseProject: Project = {
  id: 'proj-1',
  org_id: 'org-1',
  name: 'Taxi Sanchalak',
  slug: 'taxi-sanchalak',
  framework: 'nextjs',
  default_locale: 'en',
  supported_locales: ['en', 'hi'],
  auth_detection_config: {},
  chat_settings: {
    out_of_scope_message: 'Taxi queries only',
  },
  environment: 'development',
  background_id: 'untitled-blend',
  created_at: '2026-11-10T00:00:00Z',
  updated_at: '2026-11-10T00:00:00Z',
  archived_at: null,
}

describe('WidgetSettingsPanel', () => {
  beforeEach(() => {
    mocks.patchProject.mockReset().mockImplementation(async (_id, payload) => ({
      ...baseProject,
      ...payload,
    }))
    mocks.toastSuccess.mockReset()
    mocks.toastDanger.mockReset()
  })

  afterEach(cleanup)

  it('renders mascot, size, position, name, draggable, and prompt chip controls', () => {
    render(
      <WidgetSettingsPanel
        projectId="proj-1"
        project={baseProject}
        onProjectUpdate={vi.fn()}
      />
    )

    expect(screen.getByRole('radio', { name: /Guide Panda/i }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: /Cyber Cat/i })).toBeDefined()
    expect(screen.getByRole('radio', { name: /Scout Fox/i })).toBeDefined()
    expect(screen.getByRole('radio', { name: /Spark Bot/i })).toBeDefined()
    expect(screen.getByRole('radio', { name: /Icon Only/i })).toBeDefined()

    expect(screen.getByRole('radio', { name: 'Medium' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Bottom Center' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('switch', { name: 'Allow visitors to drag chat window' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('switch', { name: 'Show suggested prompt chips' }).getAttribute('aria-checked')).toBe('true')
  })

  it('saves updated mascot, size, position, header name, custom prompts, and draggable toggle', async () => {
    const onProjectUpdate = vi.fn()
    render(
      <WidgetSettingsPanel
        projectId="proj-1"
        project={baseProject}
        onProjectUpdate={onProjectUpdate}
      />
    )

    fireEvent.click(screen.getByRole('radio', { name: /Cyber Cat/i }))
    fireEvent.click(screen.getByRole('radio', { name: 'Small' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Bottom Right' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Allow visitors to drag chat window' }))
    fireEvent.change(screen.getByLabelText('Chatbot Header Name'), { target: { value: 'Taxi Helper' } })
    fireEvent.change(screen.getByLabelText('Launcher Button Label'), { target: { value: 'Help Bot' } })
    fireEvent.click(screen.getByRole('button', { name: 'Custom prompts' }))
    fireEvent.change(screen.getByLabelText('Prompt 1 label'), { target: { value: 'Book Ride' } })
    fireEvent.change(screen.getByLabelText('Prompt 1 message'), { target: { value: 'How do I book a ride?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Appearance' }))

    await waitFor(() =>
      expect(mocks.patchProject).toHaveBeenCalledWith('proj-1', {
        chat_settings: {
          out_of_scope_message: 'Taxi queries only',
          widget: {
            mascot: 'cat',
            mascotSize: 'sm',
            position: 'bottom-right',
            draggable: true,
            launcherLabel: 'Help Bot',
            assistantName: 'Taxi Helper',
            showSuggestions: true,
            maxSuggestions: 3,
            suggestions: [{ label: 'Book Ride', query: 'How do I book a ride?' }],
          },
        },
      })
    )
    expect(onProjectUpdate).toHaveBeenCalledTimes(1)
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Chatbot appearance saved.')
  })

  it('updates the interactive open chat and launcher preview live', () => {
    render(
      <WidgetSettingsPanel
        projectId="proj-1"
        project={baseProject}
        onProjectUpdate={vi.fn()}
      />
    )

    expect(screen.getByLabelText('Chatbot window preview')).toBeDefined()
    fireEvent.change(screen.getByLabelText('Chatbot Header Name'), { target: { value: 'Support Desk' } })
    expect(screen.getByText('Support Desk')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Minimize preview chat' }))
    expect(screen.getByRole('button', { name: 'Open preview chat from launcher' })).toBeDefined()
    expect(screen.getByText('Ask Guide')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Open preview chat from launcher' }))
    expect(screen.getByLabelText('Chatbot window preview')).toBeDefined()
  })
})
