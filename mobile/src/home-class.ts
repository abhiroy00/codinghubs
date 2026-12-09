import type { Course, Enrollment } from './learning'

// Only offer a player destination for courses the current account can study.
export function homeClass(courses: Course[], enrollments: Enrollment[]) {
  const accessible = courses.filter(course => course.video_count > 0 && (course.can_study ?? !course.requires_enrollment))
  const enrolled = enrollments.filter(entry => entry.availability === 'ready').map(entry => entry.learning_course_slug)
  return accessible.find(course => enrolled.includes(course.slug)) ?? accessible[0] ?? null
}

// Public third-party sample, confined to the development demo; never LMS progress.
export const demoClass = { title: 'Python for beginners', youtubeId: 'rfscVS0vtbw', author: 'freeCodeCamp.org', source: 'https://www.youtube.com/watch?v=rfscVS0vtbw' }
