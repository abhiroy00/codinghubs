import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { courseContentLabel, enrollmentTarget, readingTarget, selectedVideo, selectionAfterReport, studyTarget } from '../src/course-navigation.ts'
import { questionGroups } from '../src/lesson-content.ts'
import { playerMessage, playerNavigation, youtubeId } from '../src/video-player.ts'

test('course labels describe published content and identify an empty curriculum', () => {
  assert.equal(courseContentLabel({ video_count: 10, published_count: 0 }), '10 video lessons')
  assert.equal(courseContentLabel({ video_count: 1, published_count: 1 }), '1 video lesson · 1 written lesson')
  assert.equal(courseContentLabel({ video_count: 0, published_count: 2 }), '2 written lessons')
  assert.equal(courseContentLabel({ video_count: 0, published_count: 0 }), 'Curriculum in preparation')
})

test('accessible video courses open the shared playlist; restricted courses do not', () => {
  const course = { slug: 'python', video_count: 10, can_study: true }
  assert.deepEqual(studyTarget(course), { pathname: '/series/[course]', params: { course: 'python' } })
  assert.equal(studyTarget({ ...course, can_study: false }), null)
})

test('written courses open their first lesson, with an overview fallback for an empty curriculum', () => {
  assert.deepEqual(readingTarget({ slug: 'ai', first_lesson_slug: 'foundations' }), {
    pathname: '/lesson/[course]/[lesson]', params: { course: 'ai', lesson: 'foundations' },
  })
  assert.deepEqual(readingTarget({ slug: 'ai', first_lesson_slug: null }), { pathname: '/course/[course]', params: { course: 'ai' } })
})

test('an empty video-series summary never masks an available enrolled lesson', () => {
  const entry = { availability: 'ready', learning_course_slug: 'ai', resume_lesson_slug: 'foundations', video_series: { published_videos: 0 } }
  assert.equal(enrollmentTarget(entry).pathname, '/lesson/[course]/[lesson]')
  assert.equal(enrollmentTarget({ ...entry, video_series: { published_videos: 2 } }).pathname, '/series/[course]')
  assert.equal(enrollmentTarget({ ...entry, availability: 'access_unavailable' }), null)
})

test('playlist selection respects unlocks and recovers if a published video is removed', () => {
  const series = { videos: [{ id: 1, number: 1, unlocked: true, completed: true }, { id: 2, number: 2, unlocked: true, completed: false }, { id: 3, number: 3, unlocked: false }] }
  assert.equal(selectedVideo(series).id, 2)
  assert.equal(selectedVideo(series, 3).id, 2)
  assert.equal(selectedVideo(series, 99).id, 2)
  assert.equal(selectedVideo({ videos: [] }), undefined)
  assert.equal(selectionAfterReport(series, 1, 1, true), 2)
  assert.equal(selectionAfterReport(series, 2, 1, true), 2)
  assert.equal(selectionAfterReport(series, 1, 2, true), 1)
})

test('all LMS question categories and their full answers survive mobile presentation', () => {
  const categories = ['beginner', 'technical', 'scenarios', 'advanced', 'design', 'interview', 'tasks']
  const content = { blocks: [], ...Object.fromEntries(categories.map(key => [key, [{ question: `${key} question`, answer: `${key} answer` }]])) }
  const groups = questionGroups(content)
  assert.deepEqual(groups.map(group => group.key), categories)
  assert.equal(groups.flatMap(group => group.questions).length, 7)
  assert.deepEqual(groups.flatMap(group => group.questions.map(question => question.answer)), categories.map(key => `${key} answer`))
  assert.deepEqual(questionGroups({ blocks: [] }), [])
})

test('lesson videos recognize supported HTTPS YouTube links without accepting lookalike hosts', () => {
  for (const url of ['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk', 'https://youtube.com/shorts/abcdefghijk']) {
    assert.equal(youtubeId(url), 'abcdefghijk')
  }
  for (const url of ['https://youtube.com.evil.test/watch?v=abcdefghijk', 'javascript:alert(1)', 'https://example.com/video.mp4']) assert.equal(youtubeId(url), null)
})

test('the backend pilot assessment exposes all 31 written Q&As through the mobile reader', () => {
  const assessment = JSON.parse(readFileSync(new URL('../../backend/apps/learning/pilot-assessment.json', import.meta.url), 'utf8'))
  const groups = questionGroups({ blocks: [], ...assessment })
  assert.equal(groups.flatMap(group => group.questions).length, 31)
  for (const group of groups) assert.deepEqual(group.questions, assessment[group.key])
  assert.equal(assessment.quiz.length, 5)
  assert.equal(assessment.self_assessment.length, 4)
})

test('video bridge ignores invalid progress and navigation does not launch non-HTTPS schemes', () => {
  for (const value of ['null', '[]', '{"type":"report","position":-1}', '{"type":"report","position":1e999}', '{"type":"report","position":"10"}']) assert.equal(playerMessage(value), null)
  assert.deepEqual(playerMessage('{"type":"report","position":10}'), { type: 'report', position: 10 })
  assert.equal(playerNavigation('https://codinghubs.in'), 'internal')
  assert.notEqual(playerNavigation('https://codinghubs.in.evil.test'), 'internal')
  assert.equal(playerNavigation('intent://youtube'), 'block')
  assert.equal(playerNavigation('https://www.youtube-nocookie.com/embed/abcdefghijk', false), 'internal')
  assert.equal(playerNavigation('https://evil.test/', false), 'block')
})
