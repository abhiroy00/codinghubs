import type { Course } from './learning'

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')

/** Public metadata is browseable in demo mode, never an authenticated study grant. */
export function demoPublicLibrary(reply: unknown, sample: Course): Course[] {
  if (!Array.isArray(reply)) throw new Error('The public LMS library could not be read.')
  const seen = new Set<string>()
  const courses = reply.map((value): Course => {
    if (!record(value) || !['slug', 'title', 'summary', 'category', 'level'].every(key => typeof value[key] === 'string') ||
      !value.slug || !['video_count', 'published_count', 'module_count', 'concept_count', 'effort_hours'].every(key => typeof value[key] === 'number' && Number.isFinite(value[key]) && Number(value[key]) >= 0) ||
      typeof value.requires_enrollment !== 'boolean' || !['skills', 'outcomes', 'prerequisites'].every(key => strings(value[key])) ||
      !Array.isArray(value.sources) || !value.sources.every(item => record(item) && typeof item.title === 'string' && typeof item.url === 'string') ||
      !Array.isArray(value.projects) || !value.projects.every(item => record(item) && typeof item.name === 'string' && typeof item.brief === 'string' && strings(item.deliverables))) {
      throw new Error('The public LMS library could not be read.')
    }
    const course = value as unknown as Course
    if (seen.has(course.slug) || course.slug === sample.slug) throw new Error('The public LMS library contains duplicate courses.')
    seen.add(course.slug)
    return { ...course, can_study: false, first_lesson_slug: null, catalog_source: 'public' }
  })
  return [...courses, { ...sample, catalog_source: 'demo' }]
}

/** Keep the synthetic classroom out of live discovery counts, filters and Home rows. */
export function discoveryCourses(courses: Course[]) {
  return courses.filter(course => course.catalog_source !== 'demo')
}
