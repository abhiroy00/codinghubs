import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { learningMeta } from './learning'
import { LearnFrame } from '../learning/LearnFrame'
import { InterviewGuide } from '../interview/InterviewGuide'
import guides from '../interview/guides.json'
import { GENAI_LEVELS, genaiHubStatus } from '../learning/genai-content'
import { genaiMeta } from '../learning/genai-seo'

vi.mock('../lib/fs-css', () => ({ FS_CSS: '/free-session.css' }))
vi.mock('../locations/FsShell', () => ({ FsHeader: () => null }))
vi.mock('../components/SiteFooter', () => ({ SiteFooter: () => null }))
vi.mock('../interview/ResourceActions', () => ({ ResourceActions: () => null }))

beforeEach(() => {
  document.head.innerHTML = '<title>Account</title><meta name="robots" content="noindex, nofollow">'
})

describe('published interview indexing', () => {
  for (const slug of ['data-science', 'aws-developer-associate', 'aws-certified-solutions-architect', 'java-full-stack-developer-gen-ai', 'mern-stack', 'agentic-ai']) {
    it(`indexes the ${slug} guide, which has a COMPLETE lesson`, () => {
      const seo = learningMeta('interview', slug)
      expect(seo.robots).not.toContain('noindex')
      expect(seo.canonical).toBe(`https://codinghubs.in/interview/${slug}/`)
    })
  }
  it('indexes the published generative-ai roadmap independently of article word counts', () => {
    const seo = learningMeta('interview', 'generative-ai')
    expect(seo.robots).toBe('index, follow, max-image-preview:large')
    expect(seo.canonical).toBe('https://codinghubs.in/interview/generative-ai/')
  })
  it('indexes all published GenAI levels, including the reported Level 3 URL', () => {
    for (const level of GENAI_LEVELS) {
      const seo = genaiMeta(level.level)
      expect(seo.robots).toBe('index, follow, max-image-preview:large')
      expect(seo.canonical).toBe(`https://codinghubs.in/interview/generative-ai/levels/${level.level}/`)
    }
  })
  it('keeps missing and empty GenAI overviews out of the index', () => {
    expect(genaiMeta(99).robots).toBe('noindex, follow')
    expect(genaiMeta(3, 'does-not-exist').robots).toBe('noindex, follow')
    expect(genaiHubStatus(undefined)).toBe('PLACEHOLDER')
    expect(genaiHubStatus({ ...GENAI_LEVELS[2], articleSlugs: [] })).toBe('PLACEHOLDER')
    expect(genaiHubStatus({ ...GENAI_LEVELS[2], questionCount: 0 })).toBe('PLACEHOLDER')
    expect(genaiHubStatus({ ...GENAI_LEVELS[2], days: [] })).toBe('PLACEHOLDER')
  })
  it('indexes existing public GenAI articles independently of completeness', () => {
    for (const level of GENAI_LEVELS) for (const article of level.articleSlugs) {
      expect(genaiMeta(level.level, article.slug).robots).toBe('index, follow, max-image-preview:large')
    }
  })
  it('only describes FAQs while the lesson can display them',()=>{
    const article=GENAI_LEVELS[0].articleSlugs.find(a=>a.slug==='activation-functions')!
    const visible=JSON.stringify(genaiMeta(1,article.slug).json_ld)
    expect(visible).toContain('FAQPage')
    expect(visible).toContain(article.faqs[0].question)
    expect(JSON.stringify(genaiMeta(1,article.slug,undefined,false).json_ld)).not.toContain('FAQPage')
  })
  it('indexes an existing course without COMPLETE lessons', () => {
    expect(learningMeta('interview', 'cissp').robots).toBe('index, follow, max-image-preview:large')
  })
  it('consolidates the Data Science alias on its published primary', () => {
    const seo = learningMeta('interview', 'data-science-pro')
    expect(seo.robots).toBe('index, follow, max-image-preview:large')
    expect(seo.canonical).toBe('https://codinghubs.in/interview/data-science/')
  })
  it('indexes existing public workspaces while excluding missing routes', () => {
    expect(learningMeta('interview', 'advanced-digital-marketing').robots).toMatch(/^index, follow/)
    expect(learningMeta('interview', 'does-not-exist').robots).toContain('noindex')
  })
  it('replaces private metadata when navigating to a published guide', () => {
    render(<MemoryRouter initialEntries={['/interview/data-science/']}><LearnFrame><h1>Data Science</h1></LearnFrame></MemoryRouter>)
    expect(document.querySelectorAll('meta[name="robots"]')).toHaveLength(1)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).not.toContain('noindex')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://codinghubs.in/interview/data-science/')
  })
  for (const guide of guides) {
    it(`preserves topic guide metadata in the browser: ${guide.slug}`, () => {
      const path = `/interview/guides/${guide.slug}/`
      render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/interview/guides/:slug" element={<InterviewGuide />} /></Routes></MemoryRouter>)
      expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).not.toContain('noindex')
      expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://codinghubs.in' + path)
      expect(document.title).toContain(guide.title.slice(0, 30))
      expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain('LearningResource')
    })
  }
})
