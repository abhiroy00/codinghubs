import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api } from '../lib/api'
import { AnalyticsPreview, type StudentAnalytics } from '../../../lms/src/LearningAnalytics'

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }))

const sample: StudentAnalytics = {
  overview: {
    total_study_seconds: 3660, lessons_completed: 2, total_lessons: 5,
    overall_progress: 40, quiz_average: 78, quiz_highest: 100, quiz_attempts: 4,
    active_courses: 1, active_days: 3, consistency_percent: 27, current_streak: 2,
  },
  activity: [{ start: '2026-12-11', label: 'Fri, 11 Dec', study_seconds: 600, lessons_completed: 1, quiz_attempts: 1 }],
  courses: [{ slug: 'python', title: 'Python', completed_lessons: 2, total_lessons: 5,
    progress_percent: 40, last_activity: '2026-12-11T10:00:00Z' }],
}

describe('Dashboard learning analytics', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: sample } as never)
  })

  it('shows the learning summary, activity chart, and course progress on the dashboard', async () => {
    render(<MemoryRouter><AnalyticsPreview /></MemoryRouter>)

    expect(await screen.findByText('Progress that keeps you moving')).toBeTruthy()
    expect(screen.getByText('1h 1m')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your activity' })).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Python: 40% complete' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Download report' })).toBeTruthy()
  })

  it('updates the activity range dynamically', async () => {
    render(<MemoryRouter><AnalyticsPreview /></MemoryRouter>)
    await screen.findByText('Progress that keeps you moving')

    fireEvent.click(screen.getByRole('button', { name: '7 days' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('interval=day'), expect.anything()))
    expect(screen.getByRole('button', { name: '7 days' }).getAttribute('aria-pressed')).toBe('true')
  })
})
