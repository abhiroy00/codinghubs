import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api'
import { LessonResources } from './LessonResources'

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }))

describe('lesson resources', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: [{
      id: 4, title: 'Lesson handout', filename: 'handout.pdf', file_type: 'PDF', file_size: 2048,
      download_url: '/learning/concepts/rag/resources/4/download/',
    }] } as never)
  })

  it('shows resource type and size from the secured lesson resource API', async () => {
    render(<LessonResources slug="rag" />)
    expect(await screen.findByText('Lesson handout')).toBeTruthy()
    expect(screen.getByText('handout.pdf · 2.0 KB')).toBeTruthy()
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/learning/concepts/rag/resources/'))
  })
})
