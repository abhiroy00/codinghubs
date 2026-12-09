import type { Course, Lesson, Outline } from './learning'

export const lessonSlug = 'demo-first-program'
export const course: Course = {
  slug: 'demo-python', title: 'Demo · Python foundations', summary: 'A sample classroom for trying the app. This is local demo content, not your purchased courses.',
  category: 'Programming', level: 'beginner', skills: ['Python', 'Problem solving'], effort_hours: 1,
  requires_enrollment: false, can_study: true, published_count: 1, video_count: 0, commerce_course_slug: null,
  first_lesson_slug: lessonSlug, outcomes: ['Write your first Python statement.'], prerequisites: [], projects: [{ name: 'Hello, portfolio', brief: 'Build a small Python profile card using print().', deliverables: ['Python source file', 'Sample terminal output', 'Short explanation of your code'] }],
  sources: [{ title: 'Python tutorial', url: 'https://docs.python.org/3/tutorial/' }], module_count: 1, concept_count: 1,
}
export const lesson: Lesson = {
  slug: lessonSlug, title: 'Demo · Your first Python program', module: 'Getting started', version: 1, preview: false,
  minutes: 5, difficulty: 'beginner', outcomes: ['Use print() to display a message.'], prerequisites: [], references: course.sources,
  seo_description: 'Try reading, notes, progress and a sample quiz. Demo changes stay on this app session.',
  content: {
    concept: { blocks: [{ type: 'text', title: 'Meet Python', body: 'Python is a programming language. The print() function displays a message.' }] },
    practice: { blocks: [{ type: 'code', title: 'Say hello', body: 'print("Hello, Coding Hub!")', expected_output: 'Hello, Coding Hub!' }] },
    industry: { blocks: [{ type: 'text', title: 'Make ideas useful', body: 'Programs turn instructions into results. Start with a clear input, one small operation and an output you can check.' }] },
    assessment: { blocks: [], assignment: { title: 'Hello, portfolio', objective: 'Print a short introduction and explain your code.', deliverables: 'Share your Python code, terminal output and a short explanation.', rubric: 'Correct output, readable code and clear reasoning.' }, quiz: [{ question: 'Which function displays a message?', options: ['print()', 'input()'] }],
      beginner: [{ question: 'What does print() do?', answer: 'It displays the supplied value or message.' }], self_assessment: ['Can you explain the output before running the example?'] },
  },
}
export const outline: Outline[] = [{ number: 1, slug: 'demo-start', title: 'Getting started', objectives: course.outcomes,
  chapters: [{ title: 'First steps', concepts: [{ slug: lessonSlug, title: lesson.title, available: true, status: 'published', difficulty: 'beginner' }] }] }]
