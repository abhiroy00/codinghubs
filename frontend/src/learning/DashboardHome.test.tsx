import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import type { User } from '../lib/types'
import { DashboardHome } from '../../../lms/src/DashboardHome'
import type { Dashboard } from '../../../lms/src/Dashboard'

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), patch: vi.fn() } }))

const dashboardData: Dashboard = {
  today: '2026-12-18', completed_courses: 1, study_seconds: 5400, watched_seconds: 50000,
  streak: { current: 2, longest: 5, active_today: true },
  goal: { days_per_week: 4, active_days: 2, week: [] },
  continue: [], awaiting_review: [], resubmit: [], upcoming_classes: [], recent_activity: [],
  certificates: 0, unread_notifications: 0,
}

describe('Student dashboard learning stats', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({ data: url.includes('/lms/v1/my-learning/')
      ? { count: 2, results: [] }
      : url.includes('/learning/analytics/')
        ? { overview: {}, courses: [], activity: [] }
        : [] } as never))
    vi.mocked(api.patch).mockResolvedValue({ data: {} } as never)
  })

  it('shows verified study time and dynamically loaded enrollment totals', async () => {
    render(<MemoryRouter><DashboardHome user={{ id: 7, first_name: 'Learner' } as User}
      dashboard={{ data: dashboardData, loading: false, error: false, retry: vi.fn() }} /></MemoryRouter>)
    expect(await screen.findByText('Choose your first course')).toBeTruthy()
    expect(document.querySelector('.lp-stat-tile.navy dd')?.textContent).toBe('1.5 h')
    expect(document.querySelector('.lp-stat-tile.navy dt')?.textContent).toBe('Study time')
    expect(document.querySelector('.lp-stat-tile.blue dd')?.textContent).toBe('2')
    expect(document.querySelector('.lp-stat-tile.green dd')?.textContent).toBe('1')
  })

  it('saves a weekly goal through the existing student profile API', async () => {
    render(<MemoryRouter><DashboardHome user={{ id: 7, first_name: 'Learner' } as User}
      dashboard={{ data: dashboardData, loading: false, error: false, retry: vi.fn() }} /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit goal' }))
    fireEvent.change(screen.getByLabelText('Study days per week'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/auth/profile/student/', { weekly_goal_days: 3 }))
  })
})
