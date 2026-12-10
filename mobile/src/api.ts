import * as SecureStore from 'expo-secure-store'
import { forgetPushDevice, storedPushDevice } from './push-device'
import { DEMO_LOGIN_ENABLED } from './demo-mode'
import { demoSession } from './demo-session'

const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://codinghubs.in/api').replace(/\/+$/, '')
export function publicAssetUrl(path?: string | null) {
  if (!path) return undefined
  if (/^https:\/\//i.test(path)) return path
  return `${new URL(base).origin}${path.startsWith('/') ? path : `/${path}`}`
}
const storageKey = 'coding-hub-learn.session.v1'
const storageOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
type Tokens = { access: string; refresh: string }
export type User = { id: number; username: string; email: string; phone: string; first_name: string; last_name: string }
type AuthResult = Tokens & { user: User }
export type Registration = { username: string; email: string; password: string }

export class ApiError extends Error {
  constructor(readonly status: number, readonly body?: unknown) {
    super(status === 401 ? 'Please sign in again.' : status === 403 || status === 404
      ? 'This item is unavailable for your account.' : status === 429
        ? 'Too many requests. Try again in a moment.' : 'The request could not be completed.')
  }
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 400 && error.body && typeof error.body === 'object') {
    const detail = Object.values(error.body).find(value => typeof value === 'string' || Array.isArray(value))
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && typeof detail[0] === 'string') return detail[0]
  }
  return error instanceof ApiError ? error.message : 'Check your connection and try again.'
}

let tokens: Tokens | null = null
let revision = 0
let writeQueue: Promise<void> = Promise.resolve()
let rotating: Promise<void> | undefined
let authenticating = false
export type SessionEndReason = 'signed-out' | 'expired'
const ended = new Set<(reason: SessionEndReason) => void>()

/** Demo availability is a build option; the active session may still be a real LMS account. */
export const usingDemoSession = () => DEMO_LOGIN_ENABLED && demoSession.active()

export function onSessionEnd(callback: (reason: SessionEndReason) => void) {
  ended.add(callback)
  return () => { ended.delete(callback) }
}

function persist(next: Tokens | null) {
  const write = writeQueue.then(() => next
    ? SecureStore.setItemAsync(storageKey, JSON.stringify(next), storageOptions)
    : SecureStore.deleteItemAsync(storageKey, storageOptions))
  writeQueue = write.catch(() => undefined)
  return write
}

type ApiOptions = RequestInit & { timeoutMs?: number }

async function send<T>(path: string, { timeoutMs = 12000, ...options }: ApiOptions = {}, token?: string): Promise<T> {
  if (!base.startsWith('https://') && !(__DEV__ && /^http:\/\/[^/]+/.test(base))) throw new Error('An HTTPS API is required.')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  // A FormData body sets its own multipart boundary.
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  try {
    const response = await fetch(base + path, { ...options, headers, signal: controller.signal, credentials: 'omit' })
    const body = response.status === 204 ? null : await response.json().catch(() => undefined)
    if (!response.ok) throw new ApiError(response.status, body)
    if (response.status !== 204 && body === undefined) throw new Error('Expected a JSON response.')
    return body as T
  } finally {
    clearTimeout(timer)
  }
}

/** Fixed anonymous read: no demo identifiers, stored tokens, cookies or mutations. */
export function publicCourseCatalog() {
  return send<unknown>('/learning/courses/?student=1')
}

/** Active courses created in the admin panel; their live pages are rendered from codinghubs.in. */
export function publicAdminCourseCatalog<T>() {
  return send<T>('/courses/custom/')
}

/** No account credentials or progress writes: the server exposes only public course videos. */
export function publicVideoSeries<T>(course: string) {
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(course)) throw new Error('Invalid course.')
  return send<T>(`/learning/courses/${encodeURIComponent(course)}/public-videos/`).catch(error => {
    // Public playback has no account token. A missing route/course is not an account failure.
    if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
      error.message = 'These videos are unavailable right now. Please try again later.'
    }
    throw error
  })
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

function revoke(refresh: string, deviceToken?: string) {
  return send('/auth/logout/', json('POST', { refresh, device_token: deviceToken })).catch(() => undefined)
}

function clearSession(reason: SessionEndReason = 'expired') {
  revision += 1
  tokens = null
  const cleared = persist(null)
  ended.forEach(callback => callback(reason))
  return cleared
}

function rotate() {
  const before = tokens
  if (!before) throw new ApiError(401)
  const current = revision
  return rotating ??= send<Tokens>('/auth/refresh/', json('POST', { refresh: before.refresh }))
    .then(async next => {
      if (current !== revision) {
        void revoke(next.refresh)
        return
      }
      tokens = next
      try { await persist(next) }
      catch (error) { await clearSession(); throw error }
    }).catch(async error => {
      if (current === revision && error instanceof ApiError && (error.status === 400 || error.status === 401)) {
        await clearSession()
      }
      throw error
    }).finally(() => { rotating = undefined })
}

export async function api<T>(path: string, options?: ApiOptions): Promise<T> {
  if (usingDemoSession()) {
    let body: unknown
    try { body = typeof options?.body === 'string' ? JSON.parse(options.body) : undefined } catch { throw new ApiError(400) }
    try { return demoSession.request(path, options?.method ?? 'GET', body) as T }
    catch (error) { throw new ApiError(400, { detail: error instanceof Error ? error.message : 'This demo action is unavailable.' }) }
  }
  const before = tokens
  if (!before) throw new ApiError(401)
  const current = revision
  try {
    const data = await send<T>(path, options, before.access)
    if (current !== revision) throw new ApiError(401)
    return data
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || current !== revision || !tokens) throw error
    if (tokens === before) await rotate()
    if (current !== revision || !tokens) throw new ApiError(401)
    const data = await send<T>(path, options, tokens.access)
    if (current !== revision) throw new ApiError(401)
    return data
  }
}

export function change<T>(path: string, method: 'PATCH' | 'POST', body: unknown, timeoutMs?: number) {
  return api<T>(path, { ...json(method, body), timeoutMs })
}

export function upload<T>(path: string, form: FormData) {
  return api<T>(path, { method: 'POST', body: form, timeoutMs: 60000 })
}

export function remove(path: string) {
  return api<null>(path, { method: 'DELETE' })
}

/** An image source for a private API file. Use it after a successful API call so the access token is current. */
export function privateImage(path: string) {
  if (usingDemoSession()) return undefined
  return tokens ? { uri: base + path, headers: { Authorization: `Bearer ${tokens.access}` } } : undefined
}

export function certificateDownloadUrl(path: string) {
  if (!/^\/api\/certificates\/download\/\?t=[\w:.-]+$/.test(path)) {
    throw new Error('Invalid certificate download link.')
  }
  return new URL(base).origin + path
}

export async function restore(): Promise<User | null> {
  const current = revision
  const stored = await SecureStore.getItemAsync(storageKey, storageOptions)
  if (!stored || current !== revision) return null
  let parsed: unknown
  try { parsed = JSON.parse(stored) } catch { await clearSession(); return null }
  if (!parsed || typeof parsed !== 'object' || !('access' in parsed) || !('refresh' in parsed) ||
      typeof parsed.access !== 'string' || typeof parsed.refresh !== 'string') {
    await clearSession()
    return null
  }
  tokens = { access: parsed.access, refresh: parsed.refresh }
  try { return await api<User>('/auth/me/') }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function signIn(path: '/auth/login/' | '/auth/register/' | '/auth/google/',
  fields: Registration | Pick<Registration, 'username' | 'password'> | { credential: string; password?: string }) {
  if (authenticating) throw new Error('Sign-in is already in progress.')
  authenticating = true
  try {
    const current = revision
    await writeQueue
    const { user, access, refresh } = await send<AuthResult>(path, json('POST', fields))
    if (!access || !refresh || !user) throw new Error('Expected a native login session.')
    const pair = { access, refresh }
    if (current !== revision) { void revoke(refresh); throw new ApiError(401) }
    try { await persist(pair) }
    catch (error) { void revoke(refresh); throw error }
    if (current !== revision) { void revoke(refresh); throw new ApiError(401) }
    // Keep the demo active on a failed login; switch only after secure persistence succeeds.
    demoSession.clear()
    revision += 1
    tokens = pair
    return user
  } finally { authenticating = false }
}

export async function signOut() {
  if (usingDemoSession()) {
    demoSession.clear()
    await clearSession('signed-out')
    return
  }
  const device = await storedPushDevice().catch(() => null)
  const refresh = tokens?.refresh
  try { await clearSession('signed-out') }
  finally {
    if (refresh) void revoke(refresh, device ?? undefined)
    void forgetPushDevice().catch(() => undefined)
  }
}

export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }

export async function list<T>(path: string): Promise<T[]> {
  const rows: T[] = []
  for (let page = 1; ; page += 1) {
    const reply = await api<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}`)
    rows.push(...reply.results)
    if (!reply.next) return rows
  }
}
