import assert from 'node:assert/strict'
import test from 'node:test'
import { createDemoSession, demoIdentifier } from '../src/demo-session.ts'
import { DEMO_LOGIN_ENABLED, demoLoginEnabled } from '../src/demo-mode.ts'
import { appEntryStage } from '../src/app-entry.ts'

test('demo authentication requires development mode and an explicit preview flag', async () => {
  for (const flag of [undefined, '', '0', '1', 'true']) {
    assert.equal(demoLoginEnabled(false, flag), false)
    assert.equal(demoLoginEnabled(true, flag), flag === '1')
  }
  const beforeDev = globalThis.__DEV__
  const beforeFlag = process.env.EXPO_PUBLIC_DEMO_LOGIN
  try {
    globalThis.__DEV__ = true
    process.env.EXPO_PUBLIC_DEMO_LOGIN = '1'
    assert.equal(DEMO_LOGIN_ENABLED, false)
    const preview = await import('../src/demo-mode.ts?development-preview')
    assert.equal(preview.DEMO_LOGIN_ENABLED, true)
  } finally {
    if (beforeDev === undefined) delete globalThis.__DEV__
    else globalThis.__DEV__ = beforeDev
    if (beforeFlag === undefined) delete process.env.EXPO_PUBLIC_DEMO_LOGIN
    else process.env.EXPO_PUBLIC_DEMO_LOGIN = beforeFlag
  }
})

test('demo mobile/email/WhatsApp support OTP and password without creating real tokens', () => {
  for (const channel of ['mobile', 'email', 'whatsapp']) for (const method of ['otp', 'password']) {
    const session = createDemoSession()
    const user = session.login(channel, channel === 'email' ? 'LEARNER@example.com' : '98765 43210', method, method === 'otp' ? '123456' : 'demo1234')
    assert.equal(user.id, -1)
    assert.equal(user.username, 'demo_student')
    assert.equal(session.active(), true)
    assert.equal('access' in user || 'refresh' in user, false)
  }
})

test('invalid credentials and contact values do not open a demo session', () => {
  const session = createDemoSession()
  assert.throws(() => session.login('mobile', '9876543210', 'otp', '111111'))
  assert.throws(() => session.login('email', 'learner@example.com', 'password', 'wrong'))
  assert.equal(session.active(), false)
  for (const value of ['123', 'hello', '+91abc9876543210']) assert.throws(() => demoIdentifier('mobile', value))
  assert.throws(() => demoIdentifier('email', 'not-an-email'))
  assert.equal(demoIdentifier('whatsapp', '98765 43210'), '+919876543210')
})

test('demo data and writes are isolated between sessions, and unknown actions never fall through', () => {
  const first = createDemoSession(), second = createDemoSession()
  first.login('email', 'one@example.com', 'otp', '123456')
  second.login('email', 'two@example.com', 'otp', '123456')
  first.request('/auth/profile/', 'PATCH', { first_name: 'Changed' })
  assert.equal(first.request('/auth/me/').first_name, 'Changed')
  assert.equal(second.request('/auth/me/').first_name, 'Demo')
  first.request('/auth/profile/student/', 'PATCH', { weekly_goal_days: 5 })
  assert.equal(first.request('/lms/v1/dashboard/').goal.days_per_week, 5)
  assert.equal(second.request('/lms/v1/dashboard/').goal.days_per_week, 3)
  assert.throws(() => first.request('/auth/profile/student/', 'PATCH', { weekly_goal_days: 8 }))
  assert.throws(() => first.request('/payments/orders/', 'POST', { amount: 1 }))
  assert.throws(() => first.request('/admin/users/'))
  first.clear()
  assert.equal(first.active(), false)
  assert.throws(() => first.request('/auth/me/'))
  assert.equal(second.active(), true)
})

test('sample learning content, notes and quiz work only in the in-memory demo', () => {
  const session = createDemoSession()
  session.login('mobile', '9876543210', 'password', 'demo1234')
  const catalog = session.request('/learning/courses/?student=1')
  assert.deepEqual(session.request('/courses/certificates/'), [])
  assert.equal(catalog.length, 1)
  assert.match(catalog[0].title, /Demo/)
  const enrollment = session.request('/lms/v1/my-learning/?page=1').results[0]
  const path = `/learning/concepts/${enrollment.resume_lesson_slug}`
  session.request(`${path}/progress/`, 'PATCH', { version: 1, notes: 'Demo note', bookmark: true })
  assert.equal(session.request('/learning/progress/')[0].notes, 'Demo note')
  assert.equal(session.request(`${path}/quiz/`, 'POST', { answers: [0] }).score, 100)
  assert.equal(session.request(`${path}/quiz-attempts/?page=1`).count, 1)
  session.clear()
  session.login('mobile', '9876543210', 'otp', '123456')
  assert.equal(session.request('/learning/progress/')[0].notes, '')
  assert.equal(session.request('/lms/v1/dashboard/').goal.days_per_week, 3)
})

test('login guards the app and successful authentication opens Home directly', () => {
  const state = { checking: false, failed: false, authenticated: false }
  assert.equal(appEntryStage(state), 'login')
  assert.equal(appEntryStage({ ...state, authenticated: true }), 'app')
  assert.equal(appEntryStage({ ...state, authenticated: true, failed: true }), 'restoring')
  assert.equal(appEntryStage({ ...state, checking: true }), 'restoring')
})

