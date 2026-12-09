import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultExploreFilters, exploreCategories, exploreCourses, readyToLearn } from '../src/explore-model.ts'

const course = (slug, fields = {}) => ({
  slug, title: slug, summary: '', category: 'Development', level: 'Beginner', skills: [],
  video_count: 0, published_count: 0, requires_enrollment: false, ...fields,
})
const courses = [
  course('python', { title: 'Python foundations', skills: ['Automation'], video_count: 10 }),
  course('web', { title: 'Web development', video_count: 15, can_study: false }),
  course('data', { title: 'Data analytics', category: 'Data', level: 'Intermediate', published_count: 3 }),
  course('ai', { title: 'AI foundations', category: 'AI' }),
]
const results = filters => exploreCourses(courses, { ...defaultExploreFilters, ...filters }).map(item => item.slug)

test('search combines case-insensitive words across titles, skills and levels', () => {
  assert.deepEqual(results({ search: '  PYTHON   automation ' }), ['python'])
  assert.deepEqual(results({ search: 'data intermediate' }), ['data'])
  assert.deepEqual(results({ search: 'python missing' }), [])
})

test('category, level and published format filters compose without hiding the catalog', () => {
  assert.deepEqual(results({ category: 'Development', level: 'Beginner', collection: 'video' }), ['python', 'web'])
  assert.deepEqual(results({ collection: 'written' }), ['data'])
  assert.deepEqual(results({ category: 'Development', level: 'Intermediate' }), [])
  assert.equal(results({}).length, 4)
})

test('ready to learn excludes empty curricula and preserves the server access decision', () => {
  assert.deepEqual(results({ collection: 'ready' }), ['data', 'python'])
  assert.equal(readyToLearn(course('empty')), false)
  assert.equal(readyToLearn(course('restricted', { requires_enrollment: true, published_count: 1 })), false)
  assert.equal(readyToLearn(course('granted', { requires_enrollment: true, can_study: true, published_count: 1 })), true)
  assert.equal(readyToLearn(course('denied', { can_study: false, published_count: 1 })), false)
})

test('sorts use real published counts and do not mutate shared query data', () => {
  const original = structuredClone(courses)
  assert.deepEqual(results({ sort: 'lessons' }), ['web', 'python', 'data', 'ai'])
  assert.deepEqual(results({ sort: 'title' }), ['ai', 'data', 'python', 'web'])
  assert.deepEqual(results({}), ['data', 'python', 'web', 'ai'])
  assert.deepEqual(courses, original)
})

test('category counts and results reflect refreshed catalog data', () => {
  assert.deepEqual(exploreCategories(courses), [{ name: 'AI', count: 1 }, { name: 'Data', count: 1 }, { name: 'Development', count: 2 }])
  const refreshed = [...courses, course('new', { category: 'Data', published_count: 2 })]
  assert.equal(exploreCategories(refreshed).find(item => item.name === 'Data').count, 2)
  assert.equal(exploreCourses(refreshed, { ...defaultExploreFilters, collection: 'ready' }).length, 3)
})

test('empty and removed categories return an empty result and reset restores available courses', () => {
  assert.deepEqual(exploreCourses([], defaultExploreFilters), [])
  assert.deepEqual(results({ category: 'Removed' }), [])
  assert.deepEqual(results(defaultExploreFilters), ['data', 'python', 'web', 'ai'])
})
