import assert from 'node:assert/strict'
import test from 'node:test'
import { homeClass } from '../src/home-class.ts'
const video = (slug, extra = {}) => ({ slug, video_count: 2, requires_enrollment: false, ...extra })
test('Home class prefers an available enrolled video course', () => {
  assert.equal(homeClass([video('public'), video('mine', { can_study: true, requires_enrollment: true })], [{ availability: 'ready', learning_course_slug: 'mine' }]).slug, 'mine')
})
test('Home never advertises locked or empty courses as playable classes', () => {
  assert.equal(homeClass([video('locked', { can_study: false }), video('paid', { requires_enrollment: true }), video('written', { video_count: 0 })], []), null)
})
test('Unavailable enrollments do not take priority over playable public courses', () => {
  assert.equal(homeClass([video('public'), video('old')], [{ availability: 'access_unavailable', learning_course_slug: 'old' }]).slug, 'public')
})
test('demo Home opens public LMS videos without granting study or restricted-course access', () => {
  const free = video('python', { catalog_source: 'public', can_study: false })
  const paid = video('paid', { catalog_source: 'public', can_study: false, requires_enrollment: true })
  assert.equal(homeClass([paid, free], []).slug, 'python')
  assert.equal(homeClass([paid], []), null)
})
