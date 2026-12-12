import type { User } from './api'
import { course, lesson, lessonSlug, outline } from './demo-content.ts'
import { createDemoWork } from './demo-work.ts'
import type { Dashboard, Enrollment, Progress } from './learning'

export type DemoChannel = 'mobile' | 'email' | 'whatsapp'
export type DemoMethod = 'otp' | 'password'
export const DEMO_OTP = '123456'
export const DEMO_PASSWORD = 'demo1234'
export const DEMO_CONTACTS: Record<DemoChannel, string> = { email: 'demo@codinghubs.in', mobile: '9876543210', whatsapp: '9876543210' }

export function demoIdentifier(channel: DemoChannel, input: string) {
  if (!['mobile', 'email', 'whatsapp'].includes(channel)) throw new Error('Choose mobile, email or WhatsApp.')
  const value = input.trim()
  if (channel === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.length > 254) throw new Error('Enter a valid demo email address.')
    return value.toLowerCase()
  }
  if (!/^\+?[\d ()-]+$/.test(value)) throw new Error('Enter a valid mobile number.')
  const digits = value.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) throw new Error('Enter a mobile number with 10–15 digits.')
  return `+${digits.length === 10 ? '91' : ''}${digits}`
}

const emptyPage = () => ({ count: 0, next: null, previous: null, results: [] })
const localDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** In-memory preview only: no tokens, network fallback, external messages or durable personal data. */
export function createDemoSession() {
  let user: User | null = null
  let work = createDemoWork(lessonSlug)
  let progress: Progress = freshProgress()
  let lastLearningDay: string | null = null
  let attempts: { id: number; score: number; correct_count: number; question_count: number; is_current_version: boolean; created_at: string }[] = []
  let profile = freshProfile()
  const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

  function freshProgress(): Progress {
    return { slug: lessonSlug, version: 1, parts: [], bookmark: false, notes: '', best_score: 0, completed: false, assignment_score: null, assignment_passed: false, mastered: false }
  }
  function freshProfile() {
    return { headline: 'Exploring Coding Hub · Demo', location: '', about: 'This is a demo profile. No real account is signed in.',
      education: [], experience: [], skills: ['Python'], career_interests: ['AI'], github_url: '', linkedin_url: '', portfolio_url: '',
      has_photo: false, resume: null, weekly_goal_days: 3, updated_at: new Date().toISOString() }
  }
  function clear() { user = null; progress = freshProgress(); lastLearningDay = null; profile = freshProfile(); attempts = []; work = createDemoWork(lessonSlug) }
  function login(channel: DemoChannel, identifier: string, method: DemoMethod, secret: string) {
    if (!['otp', 'password'].includes(method)) throw new Error('Choose OTP or password.')
    const normalized = demoIdentifier(channel, identifier)
    if (secret !== (method === 'otp' ? DEMO_OTP : DEMO_PASSWORD)) throw new Error(method === 'otp' ? 'Use demo OTP 123456.' : 'Use demo password demo1234.')
    clear()
    user = { id: -1, username: 'demo_student', first_name: 'Demo', last_name: 'Learner',
      email: channel === 'email' ? normalized : 'demo@example.com', phone: channel === 'email' ? '' : normalized }
    return clone(user)
  }
  function request(path: string, method = 'GET', body?: unknown): unknown {
    if (!user) throw new Error('Sign in to the demo first.')
    const url = new URL(path, 'https://demo.invalid')
    const route = url.pathname
    const patch = body && typeof body === 'object' ? body as Record<string, unknown> : {}
    const workReply = work.request(route, method, patch)
    if (workReply !== undefined) return clone(workReply)
    if (method === 'GET' && route === '/learning/banners/') return [
      { id: 1, photo_url: 'https://images.unsplash.com/photo-1516321497487-e288fb19713f', photo_alt: 'Stock photograph of hands working together at a laptop', headline: 'Build your next skill.', destination: 'catalog', course_slug: null, display_order: 1 },
      { id: 2, photo_url: 'https://images.pexels.com/photos/177598/pexels-photo-177598.jpeg', photo_alt: 'Stock photograph of a laptop with programming code', headline: 'A little code. Every day.', destination: 'practice', course_slug: null, display_order: 2 },
    ]
    if (method === 'GET' && route === '/learning/release/') return { notes_compare_and_set: true, catalog_ready: true, release: 'demo' }
    if (method === 'GET' && route === '/courses/certificates/') return []
    if (method === 'PATCH' && route === '/auth/profile/') {
      user = { ...user, first_name: String(patch.first_name ?? user.first_name).slice(0, 150), last_name: String(patch.last_name ?? user.last_name).slice(0, 150) }
      return clone({ user })
    }
    if (method === 'PATCH' && route === '/auth/profile/student/') {
      if ('weekly_goal_days' in patch && (!Number.isInteger(patch.weekly_goal_days) || Number(patch.weekly_goal_days) < 1 || Number(patch.weekly_goal_days) > 7)) throw new Error('Choose a weekly goal from 1 to 7 days.')
      const allowed = ['headline', 'location', 'about', 'education', 'experience', 'skills', 'career_interests', 'github_url', 'linkedin_url', 'portfolio_url', 'weekly_goal_days']
      profile = { ...profile, ...Object.fromEntries(Object.entries(patch).filter(([key]) => allowed.includes(key))), updated_at: new Date().toISOString() }
      return clone(profile)
    }
    if (method === 'PATCH' && route === `/learning/concepts/${lessonSlug}/progress/`) {
      if (patch.version !== 1) throw new Error('Reopen the demo lesson before saving.')
      if ('expected_notes' in patch && patch.expected_notes !== progress.notes) throw new Error('Account notes changed. Refresh before syncing this draft.')
      if (Array.isArray(patch.parts)) {
        progress.parts = patch.parts.filter((part): part is Progress['parts'][number] => ['concept', 'practice', 'industry', 'assessment'].includes(String(part)))
        if (progress.parts.length > 0) lastLearningDay = localDateKey(new Date())
      }
      if (typeof patch.notes === 'string') progress.notes = patch.notes.slice(0, 20000)
      if (typeof patch.bookmark === 'boolean') progress.bookmark = patch.bookmark
      progress.completed = progress.parts.length === 4
      return clone(progress)
    }
    if (method === 'POST' && route === `/learning/concepts/${lessonSlug}/quiz/`) {
      const correct = Array.isArray(patch.answers) && patch.answers[0] === 0
      const score = correct ? 100 : 0
      progress.best_score = Math.max(progress.best_score, score)
      attempts.unshift({ id: attempts.length + 1, score, correct_count: correct ? 1 : 0, question_count: 1, is_current_version: true, created_at: new Date().toISOString() })
      return clone({ score, progress, feedback: [{ correct, explanation: 'Demo answer: print() displays a message.' }] })
    }
    if (method === 'POST' && route === `/learning/concepts/${lessonSlug}/mentor/`) return { answer: 'Demo guidance: print() displays your message. Try changing the text in the sample program.', sources: [] }
    if (method !== 'GET') throw new Error('This action needs a real account. Demo data stays local to this session.')
    if (route === '/auth/me/') return clone(user)
    if (route === '/auth/profile/') return clone({ user, roles: ['student'] })
    if (route === '/auth/profile/student/') return clone(profile)
    if (route === '/learning/courses/') return clone([course])
    if (route === '/learning/curriculum/') return clone(outline)
    if (route === `/learning/concepts/${lessonSlug}/`) return clone(lesson)
    if (route === '/learning/progress/') return clone([progress])
    if (route === `/learning/concepts/${lessonSlug}/quiz-attempts/`) return clone({ ...emptyPage(), count: attempts.length, results: attempts })
    if (route === '/lms/v1/my-learning/') {
      const entry: Enrollment = { enrollment_id: -1, course_title: course.title, category: course.category, availability: 'ready', learning_course_slug: course.slug,
        resume_lesson_slug: lessonSlug, progress: { published_lessons: 1, completed_lessons: progress.completed ? 1 : 0 }, video_series: null }
      return clone({ count: 1, next: null, previous: null, results: [entry] })
    }
    if (route === '/lms/v1/dashboard/') {
      const now = new Date()
      const today = localDateKey(now)
      const activeToday = lastLearningDay === today
      const weekStart = new Date(now)
      weekStart.setDate(now.getDate() - (now.getDay() + 6) % 7)
      const dashboard: Dashboard = { today, completed_courses: progress.completed ? 1 : 0, watched_seconds: 0,
        streak: { current: activeToday ? 1 : 0, longest: activeToday ? 1 : 0, active_today: activeToday }, goal: { days_per_week: profile.weekly_goal_days, active_days: activeToday ? 1 : 0,
          week: Array.from({ length: 7 }, (_, i) => { const date = new Date(weekStart); date.setDate(weekStart.getDate() + i); const key = localDateKey(date); return { date: key, active: activeToday && key === today } }) },
        continue: progress.parts.length < 4 || progress.best_score < 80
          ? [{ title: lesson.title, slug: lessonSlug, course_slug: course.slug, parts_done: progress.parts.length, best_score: progress.best_score }]
          : [],
        awaiting_review: [], resubmit: [], upcoming_classes: [], recent_activity: [], certificates: 0, unread_notifications: 0 }
      return dashboard
    }
    if (route === '/learning/summary/') return { total_concepts: 1, published_concepts: 1, mastered_concepts: 0, percent_mastered: 0,
      certificate_eligible: false, certificate_blockers: ['Demo certificates are not issued.'], modules: [{ slug: 'demo-start', title: 'Getting started', number: 1,
        total_concepts: 1, published_concepts: 1, reading_and_quiz_complete: progress.completed ? 1 : 0, assignments_passed: 0, mastered_concepts: 0 }] }
    if (route === '/certificates/mine/') return { certificates: [], applications: [] }
    if (['/payments/orders/me/', '/lms/v1/classes/', '/lms/v1/notifications/'].includes(route)) return emptyPage()
    if (route === '/lms/v1/notifications/settings/') return { email_enabled: false, email_available: false, push_available: false }
    throw new Error('This feature needs a real account. You are viewing a local demo.')
  }
  return { login, clear, request, active: () => user !== null }
}

export const demoSession = createDemoSession()
