import assert from 'node:assert/strict'
import test from 'node:test'
import { focusManager, QueryClient, QueryObserver } from '@tanstack/react-query'
import { configureLearningSync } from '../src/learning-sync.ts'

function client() {
  return configureLearningSync(new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: false, gcTime: Infinity } } }))
}

function observe(observer, predicate) {
  let unsubscribe = () => {}
  const promise = new Promise(resolve => {
    unsubscribe = observer.subscribe(result => { if (predicate(result)) resolve(result) })
    const current = observer.getCurrentResult()
    if (predicate(current)) resolve(current)
  })
  return { promise, stop: () => unsubscribe() }
}

test('opening the catalog replaces fresh cached data with newly published courses', { timeout: 2000 }, async () => {
  const queries = client()
  queries.setQueryData(['catalog'], [{ slug: 'python' }])
  const observer = new QueryObserver(queries, { queryKey: ['catalog'], queryFn: async () => [{ slug: 'python' }, { slug: 'new-course' }] })
  const watching = observe(observer, result => result.data?.length === 2)
  try { assert.equal((await watching.promise).data[1].slug, 'new-course') }
  finally { watching.stop(); queries.clear() }
})

test('foregrounding the app refreshes curriculum even when its cache is still fresh', { timeout: 2000 }, async () => {
  const queries = client()
  focusManager.setFocused(false)
  queries.mount()
  let published = ['lesson-one']
  let requests = 0
  const observer = new QueryObserver(queries, { queryKey: ['curriculum', 'python'], queryFn: async () => { requests++; return [...published] } })
  const first = observe(observer, result => result.isSuccess)
  let changed
  try {
    await first.promise
    published = ['lesson-one', 'new-lesson']
    changed = observe(observer, result => result.data?.length === 2)
    focusManager.setFocused(true)
    assert.deepEqual((await changed.promise).data, published)
    assert.equal(requests, 2)
  } finally {
    changed?.stop(); first.stop(); queries.unmount(); queries.clear(); focusManager.setFocused(undefined)
  }
})

test('discovery polling uses a minute, pauses in background and backs off to five minutes after an error', () => {
  const queries = client()
  for (const key of [['catalog'], ['curriculum', 'python'], ['enrollments'], ['banners']]) {
    const options = queries.getQueryDefaults(key)
    assert.equal(options.refetchInterval({ state: { status: 'success' } }), 60000)
    assert.equal(options.refetchInterval({ state: { status: 'error' } }), 300000)
    assert.equal(options.refetchIntervalInBackground, false)
  }
  queries.clear()
})

test('automatic discovery sync does not add polling to editing, playback or private profile/payment queries', () => {
  const queries = client()
  for (const key of ['lesson', 'series', 'progress', 'student-profile', 'payments', 'quiz-history', 'assignment-history']) {
    assert.equal(queries.getQueryDefaults([key]).refetchInterval, undefined, key)
  }
  assert.equal(queries.getQueryDefaults(['lesson', 'python', 'one']).refetchOnMount, 'always')
  assert.equal(queries.getQueryDefaults(['series', 'python']).refetchOnMount, 'always')
  queries.clear()
})
