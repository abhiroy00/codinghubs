import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
vi.mock('../lib/api', () => ({ api: { post: (...args: unknown[]) => post(...args), get: vi.fn() } }))

import { recordView } from '../content-pages/api'

describe('recordView', () => {
  beforeEach(() => {
    post.mockReset()
    post.mockResolvedValue({ status: 204 })
  })

  it('counts every successful visit, including immediate repeat visits', async () => {
    expect(await recordView('blog', 'ai-courses')).toBe(true)
    expect(await recordView('blog', 'ai-courses')).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
    expect(post).toHaveBeenCalledWith('/blogs/ai-courses/view/')
  })

  it('counts each post separately', async () => {
    await recordView('blog', 'ai-courses')
    await recordView('blog', 'another-post')
    await recordView('case', 'ai-courses')
    expect(post).toHaveBeenCalledTimes(3)
  })

  it('reports false and never throws when the request fails', async () => {
    post.mockRejectedValueOnce(new Error('network'))
    await expect(recordView('blog', 'offline-post')).resolves.toBe(false)
  })

  it('retries a failed view without waiting thirty minutes', async () => {
    post.mockRejectedValueOnce(new Error('network'))
    expect(await recordView('blog', 'retry-post')).toBe(false)
    expect(await recordView('blog', 'retry-post')).toBe(true)
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('shares concurrent duplicate requests without persisting a visit cooldown', async () => {
    let resolve: (value: unknown) => void
    post.mockReturnValueOnce(new Promise((done) => { resolve = done }))
    const first = recordView('blog', 'concurrent-post')
    const second = recordView('blog', 'concurrent-post')
    await Promise.resolve()
    resolve!({ status: 204 })
    expect(await first).toBe(true)
    expect(await second).toBe(true)
    expect(post).toHaveBeenCalledTimes(1)
  })
})
