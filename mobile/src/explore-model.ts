import type { Course } from './learning'

export type ExploreCollection = 'all' | 'video' | 'written' | 'ready' | 'saved'
export type ExploreSort = 'suggested' | 'lessons' | 'title'
export interface ExploreFilters {
  search: string
  category: string
  level: string
  collection: ExploreCollection
  sort: ExploreSort
}

export const defaultExploreFilters: ExploreFilters = {
  search: '', category: '', level: '', collection: 'all', sort: 'suggested',
}

export const hasPublishedContent = (course: Course) => course.video_count > 0 || course.published_count > 0
export const readyToLearn = (course: Course) => hasPublishedContent(course) && (course.can_study ?? !course.requires_enrollment)

/** Derive discovery results from the same published catalog and server access decision. */
export function exploreCourses(courses: Course[], filters: ExploreFilters, savedSlugs: ReadonlySet<string> = new Set()) {
  const words = filters.search.trim().toLocaleLowerCase('en-IN').split(/\s+/).filter(Boolean)
  return courses.filter(course => {
    const text = [course.title, course.summary, course.category, course.level, ...course.skills].join(' ').toLocaleLowerCase('en-IN')
    return (!filters.category || course.category === filters.category)
      && (!filters.level || course.level === filters.level)
      && (filters.collection !== 'saved' || savedSlugs.has(course.slug))
      && words.every(word => text.includes(word))
      && (filters.collection !== 'video' || course.video_count > 0)
      && (filters.collection !== 'written' || course.published_count > 0)
      && (filters.collection !== 'ready' || readyToLearn(course))
  }).sort((a, b) => {
    if (filters.sort === 'suggested') {
      const rank = (course: Course) => readyToLearn(course) ? 0 : hasPublishedContent(course) ? 1 : 2
      const difference = rank(a) - rank(b)
      if (difference) return difference
    }
    if (filters.sort === 'lessons') {
      const difference = (b.video_count + b.published_count) - (a.video_count + a.published_count)
      if (difference) return difference
    }
    return a.title.localeCompare(b.title, 'en-IN') || a.slug.localeCompare(b.slug, 'en-IN')
  })
}

export function exploreCategories(courses: Course[]) {
  const counts = new Map<string, number>()
  for (const course of courses) if (course.category) counts.set(course.category, (counts.get(course.category) ?? 0) + 1)
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'en-IN')).map(([name, count]) => ({ name, count }))
}
