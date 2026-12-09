import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import fs from 'node:fs'
import ts from 'typescript'
import { lmsDestination } from '../src/lms-destination.ts'

// Execute the real API module with platform storage/network seams replaced.
const compiled = ts.transpileModule(fs.readFileSync(new URL('../src/api.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const user = { id: 12, username: 'learner', email: '', phone: '', first_name: 'Learner', last_name: '' }
const pair = { access: 'test-access', refresh: 'test-refresh' }
function app({ demo = true, stored = null, failStorage = false, respond, beforeStore } = {}) {
  let active = demo, saved = stored
  const calls = [], events = []
  const secure = {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device',
    getItemAsync: async () => saved,
    setItemAsync: async (_, value) => { if (failStorage) throw new Error('Storage unavailable'); await beforeStore?.(); saved = value },
    deleteItemAsync: async () => { saved = null },
  }
  const modules = {
    'expo-secure-store': secure,
    './push-device': { storedPushDevice: async () => null, forgetPushDevice: async () => {} },
    './demo-mode': { DEMO_LOGIN_ENABLED: true },
    './demo-session': { demoSession: { active: () => active, clear: () => { active = false }, request: () => ({ sample: true }) } },
  }
  const exports = {}
  const context = vm.createContext({ exports, require: name => { if (!(name in modules)) throw new Error(name); return modules[name] },
    __DEV__: true, process: { env: {} }, URL, Headers, FormData, AbortController, setTimeout, clearTimeout,
    fetch: async (url, options) => {
      const call = { path: new URL(url).pathname, method: options.method ?? 'GET', headers: options.headers, credentials: options.credentials }
      calls.push(call)
      const reply = await (respond?.(call) ?? { status: 200, body: call.path.endsWith('/login/') ? { ...pair, user } : user })
      return { ok: reply.status >= 200 && reply.status < 300, status: reply.status, json: async () => reply.body }
    },
  })
  vm.runInContext(compiled, context)
  exports.onSessionEnd(reason => events.push(reason))
  return { api: exports, calls, events, demo: () => active, saved: () => saved }
}
const signIn = app => app.api.signIn('/auth/login/', { username: 'learner', password: 'test-only' })

test('demo work stays local until an actual account sign-in succeeds', async () => {
  const instance = app()
  assert.equal((await instance.api.api('/learning/progress/')).sample, true)
  assert.equal(instance.calls.length, 0)
  await signIn(instance)
  assert.equal(instance.demo(), false)
  assert.deepEqual(JSON.parse(instance.saved()), pair)
  assert.equal((await instance.api.api('/auth/me/')).id, user.id)
  assert.equal(instance.calls.at(-1).headers.get('Authorization'), 'Bearer test-access')
  await instance.api.publicCourseCatalog()
  assert.equal(instance.calls.at(-1).headers.get('Authorization'), null)
  assert.equal(instance.calls.at(-1).credentials, 'omit')
})
test('invalid real credentials preserve the current demo session', async () => {
  const instance = app({ respond: () => ({ status: 401, body: {} }) })
  await assert.rejects(signIn(instance), error => error.status === 401)
  assert.equal(instance.demo(), true)
  assert.equal(instance.saved(), null)
  assert.equal((await instance.api.api('/learning/progress/')).sample, true)
})
test('one app sign-in authenticates courses, videos, progress and certificates without separate logins', async () => {
  const instance = app()
  await signIn(instance)
  const paths = ['/learning/courses/?student=1', '/learning/curriculum/?course=python', '/learning/courses/python/videos/', '/learning/progress/', '/certificates/mine/']
  await Promise.all(paths.map(path => instance.api.api(path)))
  assert.equal(instance.calls.filter(call => call.path.endsWith('/login/')).length, 1)
  for (const call of instance.calls.slice(1)) assert.equal(call.headers.get('Authorization'), 'Bearer test-access')
})
test('demo public video playback uses only the anonymous read endpoint without account credentials', async () => {
  const instance = app({ respond: () => ({ status: 200, body: { public_playback: true, videos: [], certificate: null } }) })
  const reply = await instance.api.publicVideoSeries('python')
  assert.equal(reply.public_playback, true)
  assert.equal(instance.calls.length, 1)
  assert.equal(instance.calls[0].path, '/api/learning/courses/python/public-videos/')
  assert.equal(instance.calls[0].method, 'GET')
  assert.equal(instance.calls[0].headers.get('Authorization'), null)
  assert.equal(instance.calls[0].credentials, 'omit')
  assert.equal(instance.demo(), true)
  assert.equal(instance.saved(), null)
  assert.throws(() => instance.api.publicVideoSeries('../private'), /Invalid course/)
})
test('a missing public video endpoint does not blame the account or ask for credentials', async () => {
  for (const status of [401, 403, 404]) {
    const instance = app({ respond: () => ({ status, body: { detail: 'Not found.' } }) })
    await assert.rejects(instance.api.publicVideoSeries('python'), error => {
      assert.equal(error.status, status)
      assert.equal(instance.api.errorMessage(error), 'These videos are unavailable right now. Please try again later.')
      return true
    })
    assert.equal(instance.demo(), true)
    assert.equal(instance.calls.length, 1)
    assert.deepEqual(instance.events, [])
  }
})
test('simultaneous screen requests share one silent token refresh', async () => {
  let expired = false
  const instance = app({ demo: false, stored: JSON.stringify(pair), respond: call => {
    if (call.path.endsWith('/refresh/')) return { status: 200, body: { access: 'rotated', refresh: 'rotated-refresh' } }
    return !expired || call.headers.get('Authorization') === 'Bearer rotated' ? { status: 200, body: user } : { status: 401, body: {} }
  } })
  await instance.api.restore()
  expired = true
  await Promise.all(['/learning/courses/python/videos/', '/learning/progress/', '/certificates/mine/'].map(path => instance.api.api(path)))
  assert.equal(instance.calls.filter(call => call.path.endsWith('/refresh/')).length, 1)
  assert.equal(instance.calls.filter(call => call.path.endsWith('/login/')).length, 0)
  assert.deepEqual(instance.events, [])
})
test('failed secure storage does not activate a real session or discard demo work', async () => {
  const instance = app({ failStorage: true })
  await assert.rejects(signIn(instance), /Storage unavailable/)
  assert.equal(instance.demo(), true)
  assert.equal(instance.saved(), null)
})
test('logout during an outstanding sign-in cannot restore the ended session', async () => {
  let finish, started
  const waiting = new Promise(resolve => { started = resolve })
  const instance = app({ respond: call => call.path.endsWith('/login/') ? new Promise(resolve => { finish = resolve; started() }) : { status: 200, body: {} } })
  const pending = signIn(instance)
  await waiting
  await instance.api.signOut()
  finish({ status: 200, body: { ...pair, user } })
  await assert.rejects(pending, error => error.status === 401)
  assert.equal(instance.demo(), false)
  assert.equal(instance.saved(), null)
  await assert.rejects(instance.api.api('/auth/me/'), error => error.status === 401)
})
test('a real account restores and signs out even while demo is available in the build', async () => {
  const instance = app({ demo: false, stored: JSON.stringify(pair) })
  assert.equal((await instance.api.restore()).id, user.id)
  assert.equal(instance.calls[0].headers.get('Authorization'), 'Bearer test-access')
  await instance.api.signOut()
  assert.equal(instance.saved(), null)
  assert.deepEqual(instance.events, ['signed-out'])
  await assert.rejects(instance.api.api('/learning/progress/'), error => error.status === 401)
})
test('logout while secure token storage is pending removes the late write', async () => {
  let finish, started
  const waiting = new Promise(resolve => { started = resolve })
  const instance = app({ beforeStore: () => new Promise(resolve => { finish = resolve; started() }) })
  const pending = signIn(instance)
  await waiting
  const loggedOut = instance.api.signOut()
  finish()
  await assert.rejects(pending, error => error.status === 401)
  await loggedOut
  assert.equal(instance.saved(), null)
  await assert.rejects(instance.api.api('/auth/me/'), error => error.status === 401)
})
test('concurrent sign-ins cannot overwrite the accepted session in secure storage', async () => {
  let finish, started
  const waiting = new Promise(resolve => { started = resolve })
  const instance = app({ respond: call => call.path.endsWith('/login/') ? new Promise(resolve => { finish = resolve; started() }) : { status: 200, body: user } })
  const pending = signIn(instance)
  await waiting
  await assert.rejects(signIn(instance), /already in progress/)
  finish({ status: 200, body: { ...pair, user } })
  await pending
  assert.equal(instance.calls.filter(call => call.path.endsWith('/login/')).length, 1)
  assert.deepEqual(JSON.parse(instance.saved()), pair)
})
test('real session refresh remains authenticated instead of falling back to demo', async () => {
  const instance = app({ demo: false, stored: JSON.stringify(pair), respond: call => {
    if (call.path.endsWith('/refresh/')) return { status: 200, body: { access: 'rotated', refresh: 'rotated-refresh' } }
    return call.headers.get('Authorization') === 'Bearer rotated' ? { status: 200, body: user } : { status: 401, body: {} }
  } })
  assert.equal((await instance.api.restore()).id, user.id)
  assert.equal(instance.demo(), false)
  assert.equal(JSON.parse(instance.saved()).access, 'rotated')
})
test('expired real session clears tokens without reviving the local demo', async () => {
  const instance = app({ demo: false, stored: JSON.stringify(pair), respond: () => ({ status: 401, body: {} }) })
  assert.equal(await instance.api.restore(), null)
  assert.equal(instance.saved(), null)
  assert.equal(instance.demo(), false)
  assert.deepEqual(instance.events, ['expired'])
})
test('sign-in returns only to approved native course/video destinations', () => {
  assert.deepEqual(lmsDestination('python', 'series'), { pathname: '/series/[course]', params: { course: 'python' } })
  assert.deepEqual(lmsDestination('python', 'https://example.com'), { pathname: '/course/[course]', params: { course: 'python' } })
  for (const slug of [undefined, ['python'], '../admin', 'https://example.com', '']) assert.deepEqual(lmsDestination(slug, 'series'), { pathname: '/courses' })
})
