import { useMemo, useSyncExternalStore } from 'react'

/**
 * Reading progress for public notes, kept in this browser only: which notes a reader marked complete and the last
 * note they opened in each notebook. There is no account behind the notes, so it never leaves the device.
 */
type Progress = { done: Record<string, string[]>; last: Record<string, string> }

const KEY = 'ch-notes-progress-v1'
const EMPTY: Progress = { done: {}, last: {} }
const listeners = new Set<() => void>()
let cache: Progress | null = null

function read(): Progress {
  if (cache) return cache
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Progress> | null
    cache = { done: parsed?.done && typeof parsed.done === 'object' ? parsed.done : {}, last: parsed?.last && typeof parsed.last === 'object' ? parsed.last : {} }
  } catch { cache = EMPTY }
  return cache
}

function write(next: Progress) {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: progress lasts for this visit */ }
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) { cache = null; listener() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage) }
}

export function useNotesProgress(subject: string) {
  const progress = useSyncExternalStore(subscribe, read, () => EMPTY)
  const list = progress.done[subject]
  const done = useMemo(() => new Set(Array.isArray(list) ? list : []), [list])
  return { done, last: progress.last[subject] }
}

export function rememberNote(subject: string, topic: string) {
  const current = read()
  if (current.last[subject] !== topic) write({ ...current, last: { ...current.last, [subject]: topic } })
}

export function setNoteDone(subject: string, topic: string, finished: boolean) {
  const current = read()
  const list = (current.done[subject] ?? []).filter(slug => slug !== topic)
  write({ ...current, done: { ...current.done, [subject]: finished ? [...list, topic] : list } })
}
