import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfileDetails, type StudentProfile } from '../../../lms/src/ProfileDetails'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
  data: {
    headline: 'Learner', location: 'Delhi', about: '', education: [], experience: [],
    skills: ['Python'], career_interests: ['Data analytics'], github_url: '', linkedin_url: '', portfolio_url: '',
    has_photo: false, resume: null, updated_at: '2026-12-19T00:00:00Z',
  } as StudentProfile,
}))

vi.mock('../lib/api', () => ({ api: { get: mocks.get, patch: mocks.patch, post: mocks.post } }))
vi.mock('../../../lms/src/portal-data', () => ({
  usePortalData: () => ({ data: mocks.data, loading: false, error: null, refresh: vi.fn() }),
  RequestStatus: () => null,
}))

describe('LMS profile details', () => {
  beforeEach(() => { mocks.get.mockReset(); mocks.patch.mockReset(); mocks.post.mockReset() })

  it('edits, removes and saves skill and interest tags through the existing profile API', async () => {
    mocks.patch.mockImplementation(async (_url: string, body: Partial<StudentProfile>) => ({ data: { ...mocks.data, ...body } }))
    render(<ProfileDetails section="career" />)

    expect(screen.getByText('Python')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove skill Python' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Add skill' }), { target: { value: 'TypeScript' } })
    const skillEditor = screen.getByRole('textbox', { name: 'Add skill' }).closest('.lp-profile-tag-editor') as HTMLElement
    fireEvent.click(within(skillEditor).getByRole('button', { name: 'Add' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Add career interest' }), { target: { value: 'Machine learning' } })
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Add career interest' }), { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile details' }))

    await waitFor(() => expect(mocks.patch).toHaveBeenCalled())
    expect(mocks.patch).toHaveBeenCalledWith('/auth/profile/student/', expect.objectContaining({
      skills: ['TypeScript'], career_interests: ['Data analytics', 'Machine learning'],
    }))
    expect((await screen.findByRole('status')).textContent).toContain('Profile details saved.')
  })

  it('keeps profile photo upload connected to the authenticated upload endpoint', async () => {
    mocks.post.mockResolvedValue({ data: { ...mocks.data, has_photo: true, updated_at: '2026-12-19T00:01:00Z' } })
    mocks.get.mockResolvedValue({ data: new Blob(['profile photo'], { type: 'image/jpeg' }) })
    render(<ProfileDetails section="personal" />)
    const photo = new File(['profile photo'], 'avatar.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Upload photo'), { target: { files: [photo] } })
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/auth/profile/student/photo/', expect.any(FormData)))
  })
})
