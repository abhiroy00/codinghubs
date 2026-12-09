import assert from 'node:assert/strict'
import test from 'node:test'
import { demoPublicLibrary, discoveryCourses } from '../src/public-library.ts'
import { course as sample } from '../src/demo-content.ts'
const live = (slug, extra = {}) => ({ ...sample, slug, title: `LMS ${slug}`, video_count: 10, published_count: 3, ...extra })

test('demo discovery contains every live course and actual content counts, without the synthetic classroom', () => {
  const input = [live('python'), live('sql', { video_count: 1 }), live('upcoming', { video_count: 0, published_count: 0 })]
  const rows = demoPublicLibrary(input, sample)
  assert.deepEqual(discoveryCourses(rows).map(row => [row.slug, row.video_count, row.published_count]), [['python', 10, 3], ['sql', 1, 3], ['upcoming', 0, 0]])
  assert.equal(rows.at(-1).catalog_source, 'demo')
  assert.equal(rows.at(-1).can_study, true)
  assert.equal(input[0].can_study, true, 'normalization must not mutate server data')
})
test('anonymous catalog metadata never grants authenticated video or lesson access', () => {
  const rows = discoveryCourses(demoPublicLibrary([live('free', { can_study: true }), live('paid', { requires_enrollment: true })], sample))
  for (const row of rows) {
    assert.equal(row.can_study, false)
    assert.equal(row.first_lesson_slug, null)
    assert.equal(row.catalog_source, 'public')
  }
})
test('unpublished removals and empty catalog are reflected without seeding fake live courses', () => {
  assert.deepEqual(discoveryCourses(demoPublicLibrary([], sample)), [])
  assert.deepEqual(discoveryCourses(demoPublicLibrary([live('sql')], sample)).map(row => row.slug), ['sql'])
})
test('invalid catalog responses fail visibly rather than silently replacing the live library with samples', () => {
  for (const reply of [null, { results: [] }, [live('x', { video_count: -1 })], [live('x', { projects: [{}] })], [live('x'), live('x')]]) {
    assert.throws(() => demoPublicLibrary(reply, sample))
  }
})
test('authenticated catalog entries keep their existing discovery behavior', () => {
  const rows = [live('mine')]
  assert.deepEqual(discoveryCourses(rows), rows)
  assert.equal(rows[0].can_study, true)
})
