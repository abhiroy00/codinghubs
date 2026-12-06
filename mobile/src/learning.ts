import { api, change, list } from './api'

export type Enrollment = {
  enrollment_id: number
  course_title: string
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  learning_course_slug: string | null
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
  video_series: { published_videos: number; completed_videos: number } | null
}
export type Course = {
  slug: string; title: string; summary: string; category: string; level: string
  requires_enrollment: boolean; published_count: number; video_count: number
}
export type Outline = { slug: string; title: string; chapters: { title: string; concepts: { slug: string; title: string; available: boolean }[] }[] }
export type Resource = { title: string; url: string }
export type Block = { type: 'text' | 'code' | 'diagram' | 'video'; title?: string; body: string; transcript?: string; expected_output?: string }
export type Part = 'concept' | 'practice' | 'industry' | 'assessment'
export const partLabels: Record<Part, string> = {
  concept: 'Concept', practice: 'Practice', industry: 'Application', assessment: 'Assessment',
}
export type Lesson = {
  slug: string; title: string; version: number; seo_description: string
  references: Resource[]
  content: Record<Part, { blocks: Block[]; quiz?: { question: string; options: string[] }[]; assignment?: Record<string, string> }>
}
export type Progress = { slug: string; version: number; parts: Part[]; best_score: number; completed: boolean }
export type Submission = {
  id: string; title: string; status: 'submitted' | 'reviewed'; score: number | null; passed: boolean; feedback: string; is_current_version: boolean
}
export interface ScheduledClass {
  id: number; title: string; starts_at: string; ends_at: string; join_url: string | null
  join_state: string; provider: string | null; batch: string; mode: 'online' | 'offline'
  classroom: { name: string; address: string } | null
}

export type SeriesVideo = {
  id: number; number: number; title: string; summary: string; duration_seconds: number
  watched_seconds: number; completed: boolean; unlocked: boolean; youtube_id: string | null
}
export type Series = {
  course: { slug: string; title: string; summary: string }
  videos: SeriesVideo[]
  progress: { completed: number; total: number }
  certificate: { code: string; status: 'valid' | 'revoked' | 'replaced' } | null
}

export const enrollments = () => list<Enrollment>('/lms/v1/my-learning/')
export const catalog = () => api<Course[]>('/learning/courses/')
export const progress = () => api<Progress[]>('/learning/progress/')

export const upcomingClasses = () => list<ScheduledClass>('/lms/v1/classes/')

export const videoSeries = (course: string) => api<Series>(`/learning/courses/${encodeURIComponent(course)}/videos/`)
export const reportVideo = (video: number, position: number) =>
  change<Series>(`/learning/videos/${video}/progress/`, 'POST', { position })
