import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Profile } from '../../../lms/src/StudentPortal'
import type { User } from '../lib/types'

const mocks = vi.hoisted(() => ({ patch: vi.fn(), updateUser: vi.fn() }))
vi.mock('../lib/api', () => ({ api: { patch: mocks.patch } }))
vi.mock('../lib/auth-context', () => ({ useAuth: () => ({ updateUser: mocks.updateUser }) }))
vi.mock('../../../lms/src/ProfileDetails', () => ({
  ProfileDetails: ({ section }: { section: string }) => <div data-testid="profile-section">{section}</div>,
}))

const learner = (id: number, first: string, email: string): User => ({
  id, username: `learner${id}`, email, phone: '', first_name: first, last_name: 'Student', date_joined: '2026-01-01',
})

function page(user = learner(1, 'Asha', 'asha@example.test')) {
  return render(<MemoryRouter><Profile user={user} /></MemoryRouter>)
}

describe('LMS profile workspace', () => {
  beforeEach(() => { mocks.patch.mockReset(); mocks.updateUser.mockReset() })

  it('shows the five tabs and switches to the matching profile section', () => {
    page()
    for (const tab of ['Personal', 'Career profile', 'Education & experience', 'Resume & links', 'Security']) {
      expect(screen.getByRole('tab', { name: tab })).toBeTruthy()
    }
    fireEvent.click(screen.getByRole('tab', { name: 'Career profile' }))
    expect(screen.getByTestId('profile-section').textContent).toBe('career')
    fireEvent.click(screen.getByRole('tab', { name: 'Education & experience' }))
    expect(screen.getByTestId('profile-section').textContent).toBe('education')
    fireEvent.click(screen.getByRole('tab', { name: 'Resume & links' }))
    expect(screen.getByTestId('profile-section').textContent).toBe('links')
    fireEvent.click(screen.getByRole('tab', { name: 'Security' }))
    expect(screen.getByRole('link', { name: 'Reset password' }).getAttribute('href')).toBe('/lms/forgot-password')
  })

  it('saves the signed-in learner profile and does not render another learner’s details', async () => {
    mocks.patch.mockResolvedValue({ data: { user: { ...learner(2, 'Nisha', 'nisha@example.test'), first_name: 'Nisha' } } })
    const { rerender } = page(learner(2, 'Nisha', 'nisha@example.test'))
    expect(screen.getByText('nisha@example.test')).toBeTruthy()
    expect(screen.queryByText('asha@example.test')).toBeNull()
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Nisha R.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    await waitFor(() => expect(mocks.patch).toHaveBeenCalledWith('/auth/profile/', { first_name: 'Nisha R.', last_name: 'Student' }))
    expect(mocks.updateUser).toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toContain('Profile saved')
    rerender(<MemoryRouter><Profile user={learner(1, 'Asha', 'asha@example.test')} /></MemoryRouter>)
    expect(screen.getByText('asha@example.test')).toBeTruthy()
    expect(screen.queryByText('nisha@example.test')).toBeNull()
  })
})
