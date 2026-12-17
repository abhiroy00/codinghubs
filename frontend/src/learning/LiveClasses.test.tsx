import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LiveClasses } from '../../../lms/src/LiveClasses'
import { api } from '../lib/api'

const portal = vi.hoisted(() => ({ week: null as any, next: null as any, batches: null as any, inbox: null as any, preferences: null as any }))

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
vi.mock('../../../lms/src/portal-data', () => ({
  RequestStatus: ({ loading, error, retry }: { loading: boolean; error?: boolean; retry: () => void }) => loading ? <p>Loading classes</p> : error ? <button onClick={retry}>Try again</button> : null,
  usePortalData: (path: string) => ({
    data: path.includes('/classes/') ? (path.includes('page_size=1') ? portal.next : portal.week)
      : path.includes('/batches/') ? portal.batches
        : path.includes('/notifications/settings') ? portal.preferences : portal.inbox,
    loading: false,
    error: false,
    retry: vi.fn(),
  }),
}))

const startsAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
const endsAt = new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString()
const classRow = {
  id: 1, title: 'JavaScript Functions', batch: 'Evening batch', batch_id: 10, course_id: 4,
  course_title: 'Frontend Engineering', course_slug: 'frontend-engineering', instructor: 'Asha Educator',
  starts_at: startsAt, ends_at: endsAt, join_opens_at: new Date(new Date(startsAt).getTime() - 15 * 60 * 1000).toISOString(),
  mode: 'online', provider: 'Google Meet', classroom: null, join_url: null, join_state: 'upcoming', attendance: null,
}
const page = <T,>(results: T[]) => ({ count: results.length, results, previous: null, next: null })

describe('Live Classes workspace', () => {
  beforeEach(() => {
    portal.week = page([classRow])
    portal.next = page([classRow])
    portal.batches = page([
      { id: 10, name: 'Evening batch', course_slug: 'frontend-engineering', course_title: 'Frontend Engineering', mode: 'online', is_active: true, trainer: 'Asha Educator', classroom: null },
      { id: 11, name: 'Python batch', course_slug: 'python', course_title: 'Python for Engineers', mode: 'online', is_active: true, trainer: 'Asha Educator', classroom: null },
    ])
    portal.inbox = { ...page([]), unread_count: 0 }
    portal.preferences = { email_enabled: false, email_available: false }
    vi.mocked(api.get).mockResolvedValue({ data: classRow } as never)
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never)
    vi.mocked(api.patch).mockResolvedValue({ data: {} } as never)
  })

  it('shows real schedule data and opens an accessible class details drawer', () => {
    render(<MemoryRouter><LiveClasses /></MemoryRouter>)
    expect(screen.getAllByRole('heading', { name: 'JavaScript Functions' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'All dates' }))
    fireEvent.click(screen.getByRole('button', { name: 'View details' }))
    const dialog = screen.getByRole('dialog', { name: 'JavaScript Functions' })
    expect(dialog.textContent).toContain('Frontend Engineering')
    expect(dialog.textContent).toContain('Asha Educator')
    expect(dialog.textContent).toContain('Add to calendar')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('automatically shows the next scheduled date when there is no class today', async () => {
    const tomorrowStart = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString()
    const tomorrowClass = {
      ...classRow,
      starts_at: tomorrowStart,
      ends_at: new Date(new Date(tomorrowStart).getTime() + 60 * 60 * 1000).toISOString(),
      join_opens_at: new Date(new Date(tomorrowStart).getTime() - 15 * 60 * 1000).toISOString(),
    }
    portal.week = page([tomorrowClass])
    portal.next = page([tomorrowClass])
    render(<MemoryRouter><LiveClasses /></MemoryRouter>)
    expect(await screen.findByRole('button', { name: 'View details' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { name: 'JavaScript Functions' })).toHaveLength(2)
  })

  it('keeps scheduled joining disabled until the 15-minute window opens', () => {
    render(<MemoryRouter><LiveClasses /></MemoryRouter>)
    const buttons = screen.getAllByRole('button', { name: 'Join class' })
    expect(buttons.some(button => (button as HTMLButtonElement).disabled)).toBe(true)
  })

  it('switches between upcoming and past schedules', () => {
    render(<MemoryRouter><LiveClasses /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Past classes' }))
    expect(screen.getByRole('button', { name: 'Past classes' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('filters real schedule rows using the learner course options', () => {
    render(<MemoryRouter><LiveClasses /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'All dates' }))
    fireEvent.change(screen.getByLabelText('Course'), { target: { value: 'python' } })
    expect(screen.queryByRole('button', { name: 'View details' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Course'), { target: { value: 'frontend-engineering' } })
    expect(screen.getByRole('button', { name: 'View details' })).toBeTruthy()
  })

  it('opens the class and marks its notice read when arriving from the notification bell', async () => {
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(startsAt))
    portal.inbox = { ...page([{ id: 8, session_id: 1, label: 'Class scheduled', title: classRow.title,
      created_at: startsAt, starts_at: startsAt, read_at: null }]), unread_count: 1 }
    render(<MemoryRouter initialEntries={[`/lms/classes?session=1&date=${date}`]}><LiveClasses /></MemoryRouter>)
    expect(await screen.findByRole('dialog', { name: 'JavaScript Functions' })).toBeTruthy()
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/lms/v1/notifications/8/read/'))
  })
})
