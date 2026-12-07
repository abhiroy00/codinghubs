import type { CatalogCourse, Enrollment } from './StudentPortal'

export function courseStudyLink(course: CatalogCourse) {
  if (!(course.can_study ?? !course.requires_enrollment)) return null
  return course.video_count > 0 ? `/lms/videos/${course.slug}` : courseReadingLink(course)
}

export function courseReadingLink(course: CatalogCourse) {
  const base = `/lms/learn/${course.slug}/`
  return course.first_lesson_slug ? `${base}${course.first_lesson_slug}/` : base
}

export function enrollmentStudyLink(entry: Enrollment) {
  if (entry.availability !== 'ready' || !entry.learning_course_slug) return null
  if (entry.video_series?.published_videos) return `/lms/videos/${entry.learning_course_slug}`
  return entry.resume_lesson_slug && `/lms/learn/${entry.learning_course_slug}/${entry.resume_lesson_slug}/`
}

