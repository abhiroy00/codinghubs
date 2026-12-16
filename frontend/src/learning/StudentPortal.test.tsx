import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MyLearning, formatActivityDate, type Enrollment, type Page } from '../../../lms/src/StudentPortal'
import { enrollmentProgress } from '../../../lms/src/course-progress'

const portalData = vi.hoisted(() => ({ value: null as Page<Enrollment> | null }))

vi.mock('../../../lms/src/portal-data', () => ({
  RequestStatus: () => null,
  usePortalData: () => ({ data: portalData.value, loading: false, error: false, retry: vi.fn() }),
}))

vi.mock('../../../lms/src/Dashboard', () => ({ plural: (count: number, label: string) => `${count} ${label}${count === 1 ? '' : 's'}` }))
vi.mock('../../../lms/src/DashboardHome', () => ({ categoryIcon: () => 'book', DashboardHome: () => null }))

function enrollment(overrides: Partial<Enrollment> = {}): Enrollment {
  return {
    enrollment_id: 1,
    course_title: 'Python for Engineers',
    course_slug: 'python-engineers',
    learning_course_slug: 'python-engineers',
    category: 'Programming',
    effort_hours: 24,
    availability: 'ready',
    resume_lesson_slug: 'python-intro',
    progress: { published_lessons: 8, completed_lessons: 2 },
    video_series: null,
    last_activity_at: '2026-12-09T10:30:00Z',
    ...overrides,
  }
}

function renderMyLearning() {
  return render(<MemoryRouter initialEntries={['/lms/my-learning']}>
    <MyLearning />
  </MemoryRouter>)
}

describe('My courses', () => {
  beforeEach(() => {
    portalData.value = { count: 3, next: null, previous: null, results: [
      enrollment(),
      enrollment({ enrollment_id: 2, course_title: 'Frontend Engineering', course_slug: 'frontend-engineering', learning_course_slug: 'frontend-engineering', category: 'Software development', effort_hours: 85, last_activity_at: null, video_series: { published_videos: 10, completed_videos: 0 }, progress: null, resume_lesson_slug: null }),
      enrollment({ enrollment_id: 3, course_title: 'Completed Data Science', course_slug: 'data-science', learning_course_slug: 'data-science', availability: 'ready', progress: { published_lessons: 4, completed_lessons: 4 }, video_series: null, last_activity_at: '2026-12-08T09:00:00Z' }),
    ] }
  })

  it('shows each enrolled course once with artwork, progress, and activity details', () => {
    const {container}=renderMyLearning()
    expect(screen.getAllByRole('heading', { name: 'Python for Engineers' }).length).toBeGreaterThan(0)
    expect(screen.getByText('2 of 8 lessons complete')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Recently accessed' })).toBeNull()
    expect(container.querySelectorAll('.lp-my-course')).toHaveLength(3)
    expect(screen.getAllByText(/Last activity/)).toHaveLength(2)
    expect(screen.getAllByRole('link', { name: 'Continue' }).some(link => link.getAttribute('href') === '/lms/learn/python-engineers/python-intro/')).toBe(true)
  })

  it('searches course names and filters by their backend-derived status', () => {
    renderMyLearning()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search my courses' }), { target: { value: 'Frontend' } })
    expect(screen.getByRole('heading', { name: 'Frontend Engineering' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Python for Engineers' })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search my courses' }), { target: { value: '' } })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'completed' } })
    expect(screen.getAllByRole('heading', { name: 'Completed Data Science' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('heading', { name: 'Frontend Engineering' })).toBeNull()
  })

  it('switches between grid and list layouts and links video courses to their player', () => {
    const { container } = renderMyLearning()
    const grid = container.querySelector('.lp-my-grid')
    expect(grid).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'List view' }))
    expect(container.querySelector('.lp-my-list')).toBeTruthy()
    const videoCard = [...container.querySelectorAll<HTMLElement>('.lp-my-course')].find(card => card.textContent?.includes('Frontend Engineering'))
    expect(within(videoCard!).getByRole('link', { name: 'Start' }).getAttribute('href')).toBe('/lms/videos/frontend-engineering')
  })

  it('shows partially watched videos as in progress and offers Continue', () => {
    portalData.value!.results[1].video_series = {
      published_videos: 10, completed_videos: 0, watched_videos: 1,
      watched_seconds: 1200, total_duration_seconds: 10000,
    }
    const { container } = renderMyLearning()
    const card = [...container.querySelectorAll<HTMLElement>('.lp-my-course')].find(row => row.textContent?.includes('Frontend Engineering'))
    expect(within(card!).getByText(/20m watched/)).toBeTruthy()
    expect(within(card!).getByText(/1 video started/)).toBeTruthy()
    expect(within(card!).getByRole('link', { name: 'Continue' }).getAttribute('href')).toBe('/lms/videos/frontend-engineering')
    expect(within(card!).getByText('12% complete')).toBeTruthy()
    expect(within(card!).getAllByText('In progress')).toHaveLength(2)
  })
})

describe('recent learning date', () => {
  it('formats saved activity in the learner locale and handles invalid dates', () => {
    expect(formatActivityDate('2026-12-09T10:30:00Z')).toContain('2026')
    expect(formatActivityDate('not-a-date')).toBe('')
  })
})

describe('partial video course progress', () => {
  it('weights watched video time into overall progress while preserving completed item count', () => {
    expect(enrollmentProgress(enrollment({
      progress: null,
      video_series: { published_videos: 10, completed_videos: 0, watched_seconds: 1200, total_duration_seconds: 10000 },
    }))).toEqual({ total: 10, done: 0, percent: 12, started: true })
  })
})
