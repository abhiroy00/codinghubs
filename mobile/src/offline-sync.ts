import { ApiError, api, change } from './api'
import { progress, type Lesson, type Progress } from './learning'
import { OfflineDraftChanged, accountNotesSyncAvailable, noteSyncState, offlineNoteStamp, type OfflineIdentity, type OfflineNote } from './offline-model'
import { assertOfflineWriteEpoch, offlineWriteEpoch, loadOfflineData, saveOfflineNote } from './offline-store'

/** Server CAS protects the fresh read/PATCH gap; local CAS protects newer drafts on another mounted screen. */
export async function syncOfflineNote(user: OfflineIdentity, note: OfflineNote, replaceExpected?: string, expectedDeviceStamp?: string | null) {
  const epoch = offlineWriteEpoch()
  const currentDraft = loadOfflineData(user).notes.find(item => item.slug === note.slug && item.version === note.version)
  const expectedDraft = expectedDeviceStamp === undefined ? offlineNoteStamp(note) : expectedDeviceStamp
  if (offlineNoteStamp(currentDraft) !== expectedDraft) throw new OfflineDraftChanged()
  const [release, lesson, records] = await Promise.all([
    api<unknown>('/learning/release/'),
    api<Lesson>(`/learning/concepts/${encodeURIComponent(note.slug)}/`), progress(),
  ])
  assertOfflineWriteEpoch(epoch)
  if (!accountNotesSyncAvailable(release)) throw new Error('Account sync is not available yet. Your draft is saved on this device.')
  const account = records.find(item => item.slug === note.slug)
  const accountNotes = account?.notes ?? ''
  const state = noteSyncState(note, { version: lesson.version, notes: accountNotes })
  if (state === 'version-changed') throw new Error('This lesson has changed. Keep this draft and open the current lesson before syncing.')
  if (state === 'account-changed' && replaceExpected !== accountNotes) return { kind: 'conflict' as const, accountNotes }
  let saved: Progress
  try {
    saved = state === 'already-synced' && account ? account : await change<Progress>(
      `/learning/concepts/${encodeURIComponent(note.slug)}/progress/`, 'PATCH', { version: note.version, notes: note.notes, expected_notes: accountNotes },
    )
  } catch (error) {
    assertOfflineWriteEpoch(epoch)
    if (!(error instanceof ApiError) || error.status !== 409) throw error
    const latest = await progress()
    assertOfflineWriteEpoch(epoch)
    return { kind: 'conflict' as const, accountNotes: latest.find(item => item.slug === note.slug)?.notes ?? '' }
  }
  assertOfflineWriteEpoch(epoch)
  const next = { ...note, serverNotes: saved.notes, dirty: false, updatedAt: new Date().toISOString() }
  let deviceSaved = true
  let deviceConflict = false
  try { saveOfflineNote(user, next, expectedDraft, epoch) }
  catch (error) {
    assertOfflineWriteEpoch(epoch)
    deviceSaved = false
    deviceConflict = error instanceof OfflineDraftChanged
  }
  return { kind: 'saved' as const, note: next, progress: saved, deviceSaved, deviceConflict }
}
