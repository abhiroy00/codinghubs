import type { Course, Enrollment, Series, SeriesVideo } from './learning'
import type { IconName } from './theme'

export function categoryIcon(category: string): IconName {
  const text = category.toLowerCase()
  if (text.includes('artificial') || text.includes('ai') || text.includes('data')) return 'memory'
  if (text.includes('security')) return 'lock'
  if (text.includes('cloud') || text.includes('infrastructure')) return 'layers'
  return 'code'
}

export function canWatchCourse(course: Pick<Course, 'video_count' | 'catalog_source' | 'requires_enrollment' | 'can_study'>) {
  return course.video_count > 0 && (course.catalog_source === 'public'
    ? !course.requires_enrollment
    : (course.can_study ?? !course.requires_enrollment))
}

export function courseContentLabel(course: Pick<Course, 'video_count' | 'published_count'>) {
  const parts = []
  if (course.video_count > 0) parts.push(`${course.video_count} video ${course.video_count === 1 ? 'lesson' : 'lessons'}`)
  if (course.published_count > 0) parts.push(`${course.published_count} written ${course.published_count === 1 ? 'lesson' : 'lessons'}`)
  return parts.join(' · ') || 'Curriculum in preparation'
}

export function readingTarget(course: Pick<Course, 'slug' | 'first_lesson_slug'>) {
  return course.first_lesson_slug
    ? { pathname: '/lesson/[course]/[lesson]' as const, params: { course: course.slug, lesson: course.first_lesson_slug } }
    : { pathname: '/course/[course]' as const, params: { course: course.slug } }
}

export function studyTarget(course: Course) {
  if (!(course.can_study ?? !course.requires_enrollment)) return null
  return course.video_count > 0
    ? { pathname: '/series/[course]' as const, params: { course: course.slug } }
    : readingTarget(course)
}

export function enrollmentProgress(entry: Enrollment) {
  const hasVideoSeries = (entry.video_series?.published_videos ?? 0) > 0
  const total = hasVideoSeries ? entry.video_series!.published_videos : entry.progress?.published_lessons ?? 0
  const done = hasVideoSeries ? entry.video_series!.completed_videos : entry.progress?.completed_lessons ?? 0
  return { total, done, percent: total ? Math.round(done / total * 100) : 0 }
}

export type EnrollmentStatus = 'not-started' | 'in-progress' | 'completed' | 'unavailable'
export function enrollmentStatus(entry: Enrollment): EnrollmentStatus {
  if (entry.availability !== 'ready') return 'unavailable'
  const { done, total } = enrollmentProgress(entry)
  return !done ? 'not-started' : total && done >= total ? 'completed' : 'in-progress'
}

/** The course the learner should resume: an unfinished one they have started, then any unfinished, then any ready one. */
export function currentEnrollment(entries: Enrollment[], continueCourseSlug?: string | null) {
  const ready = entries.filter(entry => entry.availability === 'ready' && entry.learning_course_slug)
  return ready.find(entry => entry.learning_course_slug === continueCourseSlug)
    ?? ready.find(entry => { const { done, total } = enrollmentProgress(entry); return done > 0 && done < total })
    ?? ready.find(entry => { const { done, total } = enrollmentProgress(entry); return done < total })
    ?? ready[0]
}

export function enrollmentTarget(entry: Enrollment) {
  if (entry.availability !== 'ready' || !entry.learning_course_slug) return null
  if (entry.video_series && entry.video_series.published_videos > 0) {
    return { pathname: '/series/[course]' as const, params: { course: entry.learning_course_slug } }
  }
  return entry.resume_lesson_slug
    ? { pathname: '/lesson/[course]/[lesson]' as const, params: { course: entry.learning_course_slug, lesson: entry.resume_lesson_slug } }
    : { pathname: '/course/[course]' as const, params: { course: entry.learning_course_slug } }
}

export function selectedVideo(series: Series, selected?: number): SeriesVideo | undefined {
  return series.videos.find(video => video.id === selected && video.unlocked)
    ?? series.videos.find(video => video.unlocked && !video.completed)
    ?? series.videos.find(video => video.unlocked)
}

/** A late completion response must not move a learner who has already selected another episode. */
export function selectionAfterReport(series: Series, selected: number | undefined, reported: number, ended: boolean) {
  const video = series.videos.find(item => item.id === reported)
  const next = video && series.videos.find(item => item.number === video.number + 1)
  return ended && selected === reported && next?.unlocked ? next.id : selected
}
