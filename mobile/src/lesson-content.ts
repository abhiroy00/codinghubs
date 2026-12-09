import type { LessonPart, Question } from './learning'

type QuestionCategory = {
  [Key in keyof LessonPart]-?: NonNullable<LessonPart[Key]> extends Question[] ? Key : never
}[keyof LessonPart]

export const questionCategories = {
  beginner: 'Beginner questions', technical: 'Technical questions', scenarios: 'Scenarios',
  advanced: 'Advanced questions', design: 'System design', interview: 'Interview practice', tasks: 'Practice tasks',
} as const satisfies Record<QuestionCategory, string>

export function questionGroups(part: LessonPart) {
  return (Object.keys(questionCategories) as (keyof typeof questionCategories)[])
    .filter(key => part[key]?.length)
    .map(key => ({ key, title: questionCategories[key], questions: part[key]! }))
}
