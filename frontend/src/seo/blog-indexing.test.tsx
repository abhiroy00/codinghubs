import { describe, expect, it } from 'vitest'
import { listSeo } from '../content-pages/blog-seo'

describe('blog listing metadata matches server canonicals', () => {
  it('indexes category and search views with the main blog canonical', () => {
    for (const [category, query] of [['python', ''], ['', 'python'], ['python', 'flask']]) {
      for (const page of [1, 2]) {
        const seo = listSeo(category, 'Python', query, page)
        expect(seo.robots).toMatch(/^index, follow/)
        expect(seo.canonical).toBe('https://codinghubs.in/blog')
        expect(seo.og.url).toBe(seo.canonical)
      }
    }
  })
  it('keeps unfiltered pagination self-canonical', () => {
    expect(listSeo('', '', '', 1).canonical).toBe('https://codinghubs.in/blog')
    expect(listSeo('', '', '', 2).canonical).toBe('https://codinghubs.in/blog?page=2')
  })
})
