import { randomUUID } from 'expo-crypto'
import { api, change, list, publicAdminCourseCatalog, publicCourseCatalog, publicVideoSeries, remove, usingDemoSession, type Page } from './api'
import { course as sampleCourse } from './demo-content'
import { demoPublicLibrary } from './public-library'
import type { Lesson as WebLesson, Part, Progress as WebProgress } from '../../frontend/src/learning/types'

export type Enrollment = {
  enrollment_id: number
  course_slug?: string
  course_title: string
  category?: string
  effort_hours?: number | null
  cover_url?: string | null
  cover_small_url?: string | null
  last_activity_at?: string | null
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  learning_course_slug: string | null
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
  video_series: { published_videos: number; completed_videos: number } | null
}
export type Course = {
  catalog_source?: 'public' | 'demo'
  cover_url?: string | null; cover_small_url?: string | null
  slug: string; title: string; summary: string; category: string; level: string; skills: string[]
  effort_hours: number; requires_enrollment: boolean; published_count: number; video_count: number
  commerce_course_slug: string | null; can_study?: boolean; first_lesson_slug?: string | null
  outcomes: string[]; prerequisites: string[]; projects: { name: string; brief: string; deliverables: string[] }[]
  sources: Resource[]; module_count: number; concept_count: number
}
export type AdminCoursePage = { slug: string; name: string; category: string; level: string; summary: string; duration: string; module_count: number; brochure_cover_url?: string }
export type { Block, Part, LessonPart, Question } from '../../frontend/src/learning/types'
export type Outline = { number: number; slug: string; title: string; objectives: string[]; chapters: { title: string; concepts: { slug: string; title: string; available: boolean; status: string; difficulty: string }[] }[] }
export type Resource = { title: string; url: string }
export const partLabels: Record<Part, string> = {
  concept: 'Concept', practice: 'Practice', industry: 'Application', assessment: 'Assessment',
}
export type Lesson = WebLesson
export type Progress = WebProgress
export type LearningSummary = {
  total_concepts: number; published_concepts: number; mastered_concepts: number; percent_mastered: number
  certificate_eligible: boolean; certificate_blockers: string[]
  modules: { slug: string; title: string; number: number; total_concepts: number; published_concepts: number
    reading_and_quiz_complete: number; assignments_passed: number; mastered_concepts: number }[]
}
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
  thumbnail_url?: string | null
  watched_seconds: number; last_position?: number; completed: boolean; unlocked: boolean; youtube_id: string | null
}
export type Series = {
  public_playback?: boolean
  course: { slug: string; title: string; summary: string; cover_url?: string | null; cover_small_url?: string | null }
  videos: SeriesVideo[]
  progress: { completed: number; total: number }
  certificate: { code: string; status: 'valid' | 'revoked' | 'replaced' } | null
}
export type VideoLocation = { id: number; title: string; duration_seconds: number; position: number }
export type VideoNote = {
  id: number; timestamp_seconds: number; content: string; created_at: string; updated_at: string
  video: VideoLocation; course: { slug: string; title: string }
  module: { id: number; number: number; title: string } | null
}
export type VideoBookmark = {
  id: number; timestamp_seconds: number; title: string; description: string; created_at: string; updated_at: string
  video: VideoLocation; course: { slug: string; title: string }
  module: { id: number; number: number; title: string } | null
}
export type VideoResource = {
  kind: string; title: string; url?: string; body?: string
  module: { id: number; number: number; title: string } | null
  lesson: { slug: string; title: string } | null
}

export type LessonRef = { title: string; slug: string; course_slug: string | null }
export type DashboardClass = {
  id: number; title: string; starts_at: string; ends_at: string; batch: string
  mode: 'online' | 'offline'; classroom: { name: string } | null
}
export type Dashboard = {
  today: string
  completed_courses?: number
  watched_seconds?: number
  streak: { current: number; longest: number; active_today: boolean }
  goal: { days_per_week: number; active_days: number; week: { date: string; active: boolean }[] }
  continue: (LessonRef & { parts_done: number; best_score: number })[]
  awaiting_review: (LessonRef & { submitted_at: string })[]
  resubmit: (LessonRef & { score: number; reviewed_at: string })[]
  upcoming_classes: DashboardClass[]
  recent_activity: { kind: string; title: string; detail: string; at: string }[]
  certificates: number
  unread_notifications: number
}

export const enrollments = () => list<Enrollment>('/lms/v1/my-learning/')
export const catalog = async (): Promise<Course[]> => usingDemoSession()
  ? demoPublicLibrary(await publicCourseCatalog(), sampleCourse)
  : api<Course[]>('/learning/courses/?student=1')
export const adminCourseCatalog = () => publicAdminCourseCatalog<AdminCoursePage[]>()
export const progress = () => api<Progress[]>('/learning/progress/')
export const curriculum = (course: string) => api<Outline[]>(`/learning/curriculum/?course=${encodeURIComponent(course)}`)
export const learningSummary = (course: string) => api<LearningSummary>(`/learning/summary/?course=${encodeURIComponent(course)}`)
export const dashboard = () => api<Dashboard>('/lms/v1/dashboard/')
export const setWeeklyGoal = (days: number) => change('/auth/profile/student/', 'PATCH', { weekly_goal_days: days })

export const upcomingClasses = () => list<ScheduledClass>('/lms/v1/classes/')

export const videoSeries = (course: string) => usingDemoSession()
  ? publicVideoSeries<Series>(course)
  : api<Series>(`/learning/courses/${encodeURIComponent(course)}/videos/`)
export const reportVideo = (video: number, position: number) =>
  change<Series>(`/learning/videos/${video}/progress/`, 'POST', { position })
export const videoNotes = (video: number) => api<VideoNote[]>(`/learning/videos/${video}/notes/`)
export const allVideoNotes = () => list<VideoNote>('/learning/video-notes/')
export const createVideoNote = (video: number, body: Pick<VideoNote, 'timestamp_seconds' | 'content'>) =>
  change<VideoNote>(`/learning/videos/${video}/notes/`, 'POST', body)
export const updateVideoNote = (id: number, body: Pick<VideoNote, 'timestamp_seconds' | 'content'>) =>
  change<VideoNote>(`/learning/video-notes/${id}/`, 'PATCH', body)
export const deleteVideoNote = (id: number) => remove(`/learning/video-notes/${id}/`)
export const videoBookmarks = (video: number) => api<VideoBookmark[]>(`/learning/videos/${video}/bookmarks/`)
export const allVideoBookmarks = () => list<VideoBookmark>('/learning/video-bookmarks/')
export const createVideoBookmark = (video: number, body: Pick<VideoBookmark, 'timestamp_seconds' | 'title' | 'description'>) =>
  change<VideoBookmark>(`/learning/videos/${video}/bookmarks/`, 'POST', body)
export const updateVideoBookmark = (id: number, body: Pick<VideoBookmark, 'timestamp_seconds' | 'title' | 'description'>) =>
  change<VideoBookmark>(`/learning/video-bookmarks/${id}/`, 'PATCH', body)
export const deleteVideoBookmark = (id: number) => remove(`/learning/video-bookmarks/${id}/`)
export const videoResources = (course: string) => api<VideoResource[]>(`/learning/courses/${encodeURIComponent(course)}/video-resources/`)

export type AnalyticsInterval = 'day' | 'week' | 'month'
export type AnalyticsBucket = {
  start: string; end: string; label: string
  study_seconds: number; lessons_completed: number; quiz_attempts: number; average_score: number | null
}
export type StudentAnalytics = {
  range: { from: string; to: string; interval: AnalyticsInterval }
  overview: {
    total_study_seconds: number; study_time_source: string
    lessons_completed: number; total_lessons: number; overall_progress: number
    quiz_average: number | null; quiz_highest: number | null; quiz_attempts: number
    active_courses: number; active_days: number; consistency_percent: number
    current_streak: number; longest_streak: number; certificates: number
  }
  activity: AnalyticsBucket[]
  courses: { slug: string | null; title: string; completed_lessons: number; total_lessons: number; progress_percent: number; last_activity: string | null }[]
  assessment_history: { id: number; score: number; lesson_slug: string; lesson_title: string; course_slug: string | null; course_title: string; created_at: string }[]
  assessment_history_count: number
  weak_topics: { slug: string; title: string; course_slug: string | null; attempts: number; average_score: number; highest_score: number }[]
  insights: string[]
  tracking_note: string
}
export const learningAnalytics = (interval: AnalyticsInterval = 'day') => api<StudentAnalytics>(`/learning/analytics/?interval=${interval}`)

export type Discussion = {
  id: string; concept: string; title: string; question_title: string; question: string
  visibility: 'private' | 'public'; status: 'open' | 'answered'; created_at: string
  answer: string; reply_version: number; answered_by?: string | null
  course?: { slug: string; title: string } | null
  can_reply?: boolean
  replies?: { version: number; answer: string; reviewer?: string | null; created_at: string }[]
}
export type DiscussionMessage = {
  id: number; kind: string; body: string; author_name?: string | null; author_role: string
  created_at: string; updated_at: string; is_pinned: boolean; helpful_count: number
  helpful_by_me: boolean; can_edit: boolean; can_pin: boolean; can_vote: boolean
}
export const discussions = (params: { q?: string; status?: string; page?: number } = {}) => {
  const query = new URLSearchParams({ q: params.q ?? '', status: params.status ?? '', page: String(params.page ?? 1) }).toString()
  return api<Page<Discussion>>(`/learning/discussions/?${query}`)
}
export const askCommunityQuestion = (title: string, question: string) =>
  change<Discussion>('/learning/discussions/', 'POST', { request_key: randomUUID(), title, question })
export const discussionDetail = (id: string) => api<Discussion>(`/learning/doubts/${id}/`)
export const discussionMessages = (id: string, page = 1) => api<Page<DiscussionMessage>>(`/learning/doubts/${id}/messages/?page=${page}`)
export const postDiscussionMessage = (id: string, body: string) =>
  change<DiscussionMessage>(`/learning/doubts/${id}/messages/`, 'POST', { body })
export const voteDiscussionMessage = (id: number, voted: boolean) => voted
  ? api<DiscussionMessage>(`/learning/doubt-messages/${id}/vote/`, { method: 'DELETE' })
  : change<DiscussionMessage>(`/learning/doubt-messages/${id}/vote/`, 'POST', {})
