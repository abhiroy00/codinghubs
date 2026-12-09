import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { COURSE_CATALOG } from '../learning/catalog'
import { COURSE_ROADMAPS } from '../learning/course-roadmap-content'
import { GENAI_LEVELS } from '../learning/genai-content'
import { courseRoadmapMeta } from '../learning/course-roadmap-seo'
import { genaiMeta } from '../learning/genai-seo'
import { useAcademySeo } from '../learning/useAcademySeo'
import { learningMeta } from './learning'

describe('public indexing policy', () => {
  it('indexes every existing interview course, including CEH and courses without complete lessons', () => {
    for (const course of COURSE_CATALOG) {
      expect(learningMeta('interview', course.slug).robots, course.slug).toMatch(/^index, follow/)
      expect(learningMeta('courses', course.slug).robots, course.slug).toMatch(/^index, follow/)
    }
  })
  it('indexes all existing levels, articles and study briefs without a completeness threshold', () => {
    for (const course of Object.values(COURSE_ROADMAPS)) for (const level of course.levels) {
      expect(courseRoadmapMeta(course.slug, level.level).robots).toMatch(/^index, follow/)
      for (const article of level.articles) expect(courseRoadmapMeta(course.slug, level.level, article.slug).robots).toMatch(/^index, follow/)
      for (const day of level.days.filter(d => !d.article)) {
        const seo = courseRoadmapMeta(course.slug, level.level, undefined, day.day)
        expect(seo.robots).toMatch(/^index, follow/)
        expect(seo.canonical).toBe(`https://codinghubs.in/interview/${course.primary}/levels/${level.level}/days/${day.day}/`)
      }
    }
    for (const level of GENAI_LEVELS) for (const article of level.articleSlugs) {
      expect(genaiMeta(level.level, article.slug).robots).toMatch(/^index, follow/)
    }
  })
  it('retains noindex for missing routes', () => {
    expect(learningMeta('interview', 'does-not-exist').robots).toContain('noindex')
    expect(courseRoadmapMeta('cissp', 99).robots).toContain('noindex')
    expect(genaiMeta(1, 'does-not-exist').robots).toContain('noindex')
  })
  it('keeps every /learn/ view noindex even when published content is complete', () => {
    function LearningMeta() {
      useAcademySeo('Published lesson', 'Description', '/learn/ai-engineering/published/', 'COMPLETE')
      return null
    }
    const view = render(<LearningMeta />)
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    expect(document.querySelector('link[rel="canonical"]')).toBeNull()
    view.unmount()
  })
})
