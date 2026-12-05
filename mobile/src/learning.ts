import { api, list } from './api'

export type Enrollment = {
  enrollment_id: number
  course_title: string
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  learning_course_slug: string | null
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
}
export type Course = {
  slug: string; title: string; summary: string; category: string; level: string
  requires_enrollment: boolean; published_count: number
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
  id: string; title: string; status: 'submitted' | 'reviewed'; score: number | null; feedback: string; is_current_version: boolean
}
type Batch = { id: number; name: string; mode: 'online' | 'offline'; classroom: { name: string; address: string } | null }
type Session = { id: number; title: string; starts_at: string; ends_at: string; cancelled: boolean; join_url: string | null }
export type ScheduledClass = Session & { batch: Batch }

export const enrollments = () => list<Enrollment>('/lms/v1/my-learning/')
export const catalog = () => api<Course[]>('/learning/courses/')
export const progress = () => api<Progress[]>('/learning/progress/')

export async function upcomingClasses() {
  const batches = await list<Batch>('/lms/v1/batches/')
  const now = Date.now()
  const groups = await Promise.all(batches.map(async batch => {
    const sessions = await list<Session>(`/lms/v1/batches/${batch.id}/sessions/?upcoming=1`)
    return sessions.filter(session => !session.cancelled && Date.parse(session.ends_at) > now)
      .map(session => ({ ...session, batch }))
  }))
  return groups.flat().sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
}
