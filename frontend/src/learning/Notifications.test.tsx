import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationsPage } from '../../../lms/src/Notifications'
import { NOTIFICATION_STATE_CHANGED } from '../../../lms/src/notification-events'
import { api } from '../lib/api'

const mockData = vi.hoisted(() => ({ classes: undefined as any, learning: undefined as any }))

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../../../lms/src/portal-data', () => ({
  RequestStatus: ({ loading, error, retry }: { loading: boolean; error?: boolean; retry: () => void }) =>
    loading ? <p>Loading notifications</p> : error ? <button onClick={retry}>Try again</button> : null,
  usePortalData: (path: string) => ({
    data: path.includes('/lms/v1/notifications') ? mockData.classes : mockData.learning,
    loading: false,
    error: false,
    retry: vi.fn(),
  }),
}))

describe('Student notifications page', () => {
  beforeEach(() => {
    mockData.classes = { count: 0, results: [], previous: null, next: null, unread_count: 0 }
    mockData.learning = { count: 1, results: [{ id: 12, kind: 'new_announcement', title: 'Holiday schedule',
      lesson: '', doubt_id: '', announcement_id: 6, created_at: '2026-12-17T10:00:00Z', read_at: null }],
      previous: null, next: null, unread_count: 1 }
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never)
  })

  it('links an announcement notification to its detail view and marks it read', async () => {
    const refresh = vi.fn()
    window.addEventListener(NOTIFICATION_STATE_CHANGED, refresh)
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Open announcement' }).getAttribute('href'))
      .toBe('/lms/discussions?tab=announcements&announcement=6')
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/learning/doubt-notifications/12/read/'))
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    window.removeEventListener(NOTIFICATION_STATE_CHANGED, refresh)
  })
})
