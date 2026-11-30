/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { RELATED_COURSE_SLUGS } from '../learning/relatedArticles'
import { COURSE_BY_SLUG } from '../learning/catalog'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Blog slugs are checked against the seeded posts in scripts/validate-seo.mjs (it can read the backend folder).
describe('course related guides', () => {
  it('belong to courses that exist', () => {
    // These editable courses are seeded by Django, rather than duplicated in the static catalogue.
    const seed = readFileSync(resolve('../backend/apps/courses/migrations/0012_seed_automation_courses.py'), 'utf8')
    const customSlugs = new Set([...seed.matchAll(/^        'slug': '([a-z0-9-]+)'/gm)].map(match => match[1]))
    expect(customSlugs.size).toBeGreaterThan(0)
    expect(RELATED_COURSE_SLUGS.filter(slug => !COURSE_BY_SLUG.has(slug) && !customSlugs.has(slug))).toEqual([])
  })
})
