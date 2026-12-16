import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { api } from '../lib/api'
import { SavedVideoBookmarks } from '../../../lms/src/Notebook'

vi.mock('../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

const bookmark = {
  id: 41, kind: 'video_bookmark', title: 'Saved video bookmark', description: '',
  created_at: '2026-12-16T10:00:00Z', updated_at: '2026-12-16T10:00:00Z', deleted_at: null, document_version: 1765888800000000,
  is_starred: false, revision_status: 'none', timestamp_seconds: 74,
  course: { slug: 'python', title: 'Python for Engineers' }, module: { id: 2, number: 1, title: 'Getting started' },
  lesson: null, video: { id: 8, title: 'Variables', duration_seconds: 300, position: 1 }, source_url: '/lms/videos/python?episode=8&t=74',
}

describe('My Notebook route compatibility', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (String(url).includes('/learning/courses/')) return { data: [{ slug: 'python', title: 'Python for Engineers', can_study: true }] } as never
      const params = config?.params as { tab?: string } | undefined
      return { data: { count: 1, next: null, previous: null, results: params?.tab === 'bookmarks' ? [bookmark] : [] } } as never
    })
  })

  it('keeps /lms/bookmarks working as the unified Bookmarks tab', async () => {
    render(<MemoryRouter initialEntries={['/lms/bookmarks']}><SavedVideoBookmarks /></MemoryRouter>)
    expect(await screen.findByText('Saved video bookmark')).toBeTruthy()
    expect(screen.getAllByText('Variables').length).toBeGreaterThan(1)
    await waitFor(() => expect(vi.mocked(api.get)).toHaveBeenCalledWith('/learning/notebook/', expect.objectContaining({ params: expect.objectContaining({ tab: 'bookmarks' }) })))
    expect(screen.getByRole('navigation', { name: 'Notebook sections' })).toBeTruthy()
  })
})
