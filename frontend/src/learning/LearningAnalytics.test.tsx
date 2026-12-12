import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api } from '../lib/api'
import { AnalyticsPreview, LearningAnalyticsPage, type StudentAnalytics } from '../../../lms/src/LearningAnalytics'

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }))

const sample: StudentAnalytics = {
  range: { from: '2026-12-01', to: '2026-12-11', interval: 'day' },
  overview: {
    total_study_seconds: 3660, study_time_source: 'verified video watch progress',
    lessons_completed: 2, total_lessons: 5, overall_progress: 40, quiz_average: 78,
    quiz_highest: 100, quiz_attempts: 4, active_courses: 1, active_days: 3,
    consistency_percent: 27, current_streak: 2, longest_streak: 4, certificates: 1,
  },
  activity: [{ start: '2026-12-11', end: '2026-12-11', label: 'Fri, 11 Dec', study_seconds: 600,
    lessons_completed: 1, quiz_attempts: 1, average_score: 78 }],
  courses: [{ slug: 'python', title: 'Python', completed_lessons: 2, total_lessons: 5,
    progress_percent: 40, last_activity: '2026-12-11T10:00:00Z' }],
  assessment_history: [{ id: 1, score: 78, correct_count: 3, question_count: 4, lesson_slug: 'loops',
    lesson_title: 'Loops', course_slug: 'python', course_title: 'Python', created_at: '2026-12-11T10:00:00Z' }],
  assessment_history_count: 1,
  weak_topics: [],
  insights: ['You studied on 3 of 11 days in this date range (27% consistency).'],
  tracking_note: 'Study time counts accepted video progress.',
}

describe('Student learning analytics', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: sample } as never)
  })

  it('shows overview, course and quiz history and lets the learner change chart granularity', async () => {
    render(<MemoryRouter><LearningAnalyticsPage /></MemoryRouter>)

    expect(await screen.findByText('Verified video study time')).toBeTruthy()
    expect(screen.getByText('1h 1m')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Python' })).toBeTruthy()
    expect(screen.getByText('Loops')).toBeTruthy()
    expect(screen.getByRole('img', { name: /Study time, lesson completions, and quiz attempts/ })).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'month' } })
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('interval=month'), expect.anything()))
  })

  it('submits a custom date range and exposes report download', async () => {
    render(<MemoryRouter><LearningAnalyticsPage /></MemoryRouter>)
    await screen.findByText('Verified video study time')
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-05' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('from=2026-12-05'), expect.anything()))
    expect(screen.getByRole('button', { name: 'Download report' })).toBeTruthy()
  })

  it('integrates a live analytics overview and interactive date ranges into the dashboard', async () => {
    render(<MemoryRouter><AnalyticsPreview /></MemoryRouter>)

    expect(await screen.findByText('Progress that keeps you moving')).toBeTruthy()
    expect(screen.getAllByText('Study time').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Your activity' })).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Python: 40% complete' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '7 days' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('interval=day'), expect.anything()))
    expect(screen.getByRole('link', { name: /Full progress report/ })).toBeTruthy()
  })
})
