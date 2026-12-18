import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api } from '../lib/api'
import { AnalyticsPreview, LearningActivityHeatmap, StudentAnalyticsPage, type StudentAnalytics } from '../../../lms/src/LearningAnalytics'

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }))

const sample: StudentAnalytics = {
  overview: {
    total_study_seconds: 3660, lessons_completed: 2, total_lessons: 5,
    range_study_seconds: 600, range_lessons_completed: 1,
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

  it('renders 52 weeks and calculates heatmap summaries from real activity rows', async () => {
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    vi.mocked(api.get).mockResolvedValue({ data: { ...sample, activity: [{ start: today, label: 'Today', study_seconds: 1800, lessons_completed: 1, quiz_attempts: 2, activity_events: 3 }] } } as never)
    render(<MemoryRouter><LearningActivityHeatmap /></MemoryRouter>)

    expect(await screen.findByRole('group', { name: 'Learning activity heatmap for 52 weeks' })).toBeTruthy()
    expect(document.querySelectorAll('.lp-heatmap-cell')).toHaveLength(364)
    expect(screen.getByRole('button', { name: '3 months' })).toBeTruthy()
    expect(screen.getByText('Active days')).toBeTruthy()
    expect(screen.getByText('0.5 h')).toBeTruthy()
    expect(screen.getByText('Lessons completed')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Full Progress/ }).getAttribute('href')).toBe('/lms/analytics')
    fireEvent.click(screen.getByRole('button', { name: /30 min study/ }))
    expect(screen.getByText('Learning activity recorded')).toBeTruthy()
    expect(document.querySelector('.lp-heatmap-selected dl > div:nth-child(2) dd')?.textContent).toBe('1')
  })

  it('provides the detailed progress report and date controls', async () => {
    render(<MemoryRouter><StudentAnalyticsPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Learning progress' })).toBeTruthy()
    expect(screen.getByText('10m', { selector: '.lp-analytics-page-overview strong' })).toBeTruthy()
    expect(screen.getByText('1', { selector: '.lp-analytics-page-overview strong' })).toBeTruthy()
    const from = screen.getByLabelText('From') as HTMLInputElement
    expect(from).toBeTruthy()
    expect(screen.getByLabelText('To')).toBeTruthy()
    expect(screen.getByLabelText('Group by')).toBeTruthy()
    expect(from.getAttribute('min')).toBeTruthy()
    expect((screen.getByLabelText('To') as HTMLInputElement).getAttribute('max')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Download report' })).toBeTruthy()

    fireEvent.change(from, { target: { value: '2026-12-01' } })
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(
      expect.stringContaining('from=2026-12-01'), expect.anything(),
    ))
  })

  it('switches the activity chart between study, lesson and quiz metrics', async () => {
    render(<MemoryRouter><StudentAnalyticsPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Learning progress' })
    expect(screen.getByRole('button', { name: 'Study time' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('img', { name: 'Study hours over the selected date range' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Lessons' }))
    expect(screen.getByRole('button', { name: 'Lessons' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('img', { name: 'Lessons completed over the selected date range' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Quizzes' }))
    expect(screen.getByRole('button', { name: 'Quizzes' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('img', { name: 'Quiz attempts over the selected date range' })).toBeTruthy()
  })

  it('switches to monthly analytics and downloads the selected report', async () => {
    const originalCreateUrl = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
    const originalRevokeUrl = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')
    const createUrl = vi.fn(() => 'blob:student-report')
    const revokeUrl = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createUrl })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeUrl })
    const clickLink = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    render(<MemoryRouter><StudentAnalyticsPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Learning progress' })

    fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'month' } })
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining('interval=month'), expect.anything()))
    fireEvent.click(screen.getByRole('button', { name: 'Download report' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/learning/analytics/', expect.objectContaining({
      params: expect.objectContaining({ interval: 'month', download: 'csv' }), responseType: 'blob',
    })))
    expect(createUrl).toHaveBeenCalled()
    expect(clickLink).toHaveBeenCalled()
    expect(revokeUrl).toHaveBeenCalledWith('blob:student-report')
    if (originalCreateUrl) Object.defineProperty(URL, 'createObjectURL', originalCreateUrl)
    else Reflect.deleteProperty(URL, 'createObjectURL')
    if (originalRevokeUrl) Object.defineProperty(URL, 'revokeObjectURL', originalRevokeUrl)
    else Reflect.deleteProperty(URL, 'revokeObjectURL')
    clickLink.mockRestore()
  })
})
