import type { Outline, Progress } from './learning'

export type WorkspaceTab = 'learn' | 'notes' | 'resources' | 'doubts'
export const workspaceTabs: { value: WorkspaceTab; label: string }[] = [
  { value: 'learn', label: 'Learn' }, { value: 'notes', label: 'Notes' },
  { value: 'resources', label: 'Resources' }, { value: 'doubts', label: 'Doubts' },
]

export function workspaceTab(value?: string): WorkspaceTab {
  return workspaceTabs.some(tab => tab.value === value) ? value as WorkspaceTab : 'learn'
}

export function publishedLessons(outline: Outline[]) {
  return outline.flatMap(module => module.chapters.flatMap(chapter => chapter.concepts
    .filter(lesson => lesson.available)
    .map(lesson => ({ ...lesson, module: module.title, moduleNumber: module.number, chapter: chapter.title }))))
}

/** Curriculum order decides the next step; only server-completed records are skipped. */
export function nextPractice(outline: Outline[], progress: Progress[]) {
  const lessons = publishedLessons(outline)
  return lessons.find(lesson => !progress.find(row => row.slug === lesson.slug)?.completed) ?? lessons[0]
}

export type PracticeAttempt = { id: number; score: number; correct_count: number; question_count: number; is_current_version: boolean; created_at: string }

/** The endpoint returns newest first. Ignore attempts from an older published version. */
export function revisionAttempt(attempts: PracticeAttempt[]) {
  const latest = attempts.find(attempt => attempt.is_current_version)
  return latest && latest.score < 100 ? latest : undefined
}
