import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { StudentDiscussions } from '../../../lms/src/DoubtDiscussion'

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

describe('LMS doubt discussions', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: { count: 0, results: [], next: null, previous: null } } as never)
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never)
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: () => 'request-key' } })
  })

  it('submits a general community question without requiring a course or lesson', async () => {
    render(<MemoryRouter initialEntries={['/lms/discussions']}><StudentDiscussions /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Ask the community' })).toBeTruthy()
    expect(screen.queryByLabelText('Course')).toBeNull()
    expect(screen.queryByLabelText('Lesson')).toBeNull()
    fireEvent.change(screen.getByLabelText('Question title'), { target: { value: 'Why does this return None?' } })
    fireEvent.change(screen.getByLabelText('Details'), { target: { value: 'I tried returning the value but do not understand this output.' } })
    expect(screen.queryByLabelText(/Who can see this/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Submit question' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/learning/discussions/', {
      request_key: 'request-key', title: 'Why does this return None?',
      question: 'I tried returning the value but do not understand this output.',
    }))
  })
})
