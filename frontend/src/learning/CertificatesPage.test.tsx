import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Certificates } from '../../../lms/src/StudentPortal'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  mine: { applications: [] as Array<Record<string, unknown>>, certificates: [] as Array<Record<string, unknown>> },
  roadmap: [] as Array<Record<string, unknown>>,
  retry: vi.fn(),
}))

vi.mock('../../../frontend/src/lib/api', () => ({ api: { get: mocks.get, post: mocks.post } }))
vi.mock('../../../lms/src/portal-data', () => ({
  RequestStatus: () => null,
  usePortalData: (path: string) => ({
    data: path === '/certificates/mine/' ? mocks.mine : mocks.roadmap,
    loading: false,
    error: false,
    retry: mocks.retry,
  }),
}))
vi.mock('../../../lms/src/DashboardHome', () => ({ categoryIcon: () => 'book', DashboardHome: () => null }))
vi.mock('../../../lms/src/Dashboard', () => ({ plural: (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}` }))

function renderCertificates(path = '/lms/certificates') {
  return render(<MemoryRouter initialEntries={[path]}><Certificates /></MemoryRouter>)
}

describe('LMS certificate workspace', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.post.mockReset()
    mocks.retry.mockReset()
    mocks.mine = { applications: [], certificates: [] }
    mocks.roadmap = []
  })

  it('shows live empty-state totals and switches among all four service tabs', () => {
    renderCertificates()
    expect(screen.getByRole('heading', { name: 'No certificates issued yet' })).toBeTruthy()
    expect(document.querySelector('.lp-certificates-stats dd')?.textContent).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'View sample' }))
    const sample = screen.getByRole('dialog', { name: 'Institute certificate' })
    expect(sample.querySelector('img')?.getAttribute('src')).toBe('/assets/certificate-of-completion.jpg')
    expect(screen.getAllByText('SAMPLE').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Close sample certificate' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: 'Applications' }))
    expect(screen.getByRole('heading', { name: 'Your applications' })).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Verify' }))
    expect(screen.getByRole('heading', { name: 'Verify a certificate' })).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Apply' }))
    expect(screen.getByRole('heading', { name: 'Apply for an institute certificate' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Apply' }).getAttribute('aria-selected')).toBe('true')
  })

  it('submits the existing application API and exposes server-owned review status', async () => {
    mocks.mine.applications = [{ id: 9, full_name: 'Asha Sharma', course_name: 'Data Science', batch: 'Weekend', completed_on: '2026-11-20', status: 'pending', staff_note: '', created_at: '2026-12-01T12:00:00Z' }]
    mocks.post.mockResolvedValue({ data: { id: 10 } })
    renderCertificates('/lms/certificates?tab=apply')

    fireEvent.change(screen.getByLabelText('Full name for certificate *'), { target: { value: 'Riya Kumari' } })
    fireEvent.change(screen.getByLabelText('Course *'), { target: { value: 'Python Engineering' } })
    fireEvent.change(screen.getByLabelText('Course completed on *'), { target: { value: '2026-10-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }))

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/certificates/applications/', expect.objectContaining({
      full_name: 'Riya Kumari', course_name: 'Python Engineering', completed_on: '2026-10-01',
    })))
    expect(mocks.retry).toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('application was sent')
    expect(screen.getByText('Pending review')).toBeTruthy()
  })

  it('validates optional phone input before sending an application', async () => {
    renderCertificates('/lms/certificates?tab=apply')
    fireEvent.change(screen.getByLabelText('Full name for certificate *'), { target: { value: 'Riya Kumari' } })
    fireEvent.change(screen.getByLabelText('Course *'), { target: { value: 'Python Engineering' } })
    fireEvent.change(screen.getByLabelText('Course completed on *'), { target: { value: '2026-10-01' } })
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }))
    expect((await screen.findByRole('alert')).textContent).toContain('10 to 13 digits')
    expect(mocks.post).not.toHaveBeenCalled()
  })

  it('uses the public verification endpoint and displays only public certificate fields', async () => {
    mocks.get.mockResolvedValue({ data: { status: 'valid', certificate: { code: 'CH-ABCD-EFGH-JKMN', initials: 'A. S.', course_name: 'Data Science', completed_on: '2026-10-01', issued_on: '2026-12-01' } } })
    renderCertificates('/lms/certificates?tab=verify')
    fireEvent.change(screen.getByLabelText('Certificate ID'), { target: { value: 'CH-ABCD-EFGH-JKMN' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }))

    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/certificates/verify/', { params: { id: 'CH-ABCD-EFGH-JKMN' } }))
    expect(await screen.findByRole('heading', { name: 'Valid certificate' })).toBeTruthy()
    expect(screen.getByText('A. S.')).toBeTruthy()
  })
})
