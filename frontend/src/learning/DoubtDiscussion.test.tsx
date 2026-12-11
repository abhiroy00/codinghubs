import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { StudentDiscussions } from '../../../lms/src/DoubtDiscussion'

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

describe('LMS doubt discussions', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation(async (path: string) => {
      if (path.includes('/concepts/')) return { data: { version: 3 } } as never
      return { data: { count: 0, results: [], next: null, previous: null } } as never
    })
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never)
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: () => 'request-key' } })
  })

  it('submits a lesson question privately by default with the current lesson version', async () => {
    render(<MemoryRouter initialEntries={['/lms/discussions?course=python&lesson=python-basics']}><StudentDiscussions /></MemoryRouter>)
    fireEvent.change(screen.getByLabelText('Question title'), { target: { value: 'Why does this return None?' } })
    fireEvent.change(screen.getByLabelText('Details'), { target: { value: 'I tried returning the value but do not understand this output.' } })
    expect(screen.getByLabelText('Who can see this?')).toHaveProperty('value', 'private')
    fireEvent.click(screen.getByRole('button', { name: 'Submit question' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/learning/concepts/python-basics/doubts/', {
      request_key: 'request-key', version: 3, title: 'Why does this return None?',
      question: 'I tried returning the value but do not understand this output.', visibility: 'private',
    }))
  })

  it('allows the learner to explicitly choose a public lesson discussion', () => {
    render(<MemoryRouter><StudentDiscussions /></MemoryRouter>)
    fireEvent.change(screen.getByLabelText('Who can see this?'), { target: { value: 'public' } })
    expect(screen.getByLabelText('Who can see this?')).toHaveProperty('value', 'public')
  })
})
