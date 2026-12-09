import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { useAuth } from './auth'
import { updateProgress } from './LessonAssessment'
import { OfflineDraftChanged, offlineNoteStamp, type OfflineNote } from './offline-model'
import { loadOfflineData, offlineWriteEpoch, saveOfflineNote, subscribeOfflineChanges } from './offline-store'
import { syncOfflineNote } from './offline-sync'
import { Button, Field, styles } from './ui'

export function OfflineNoteEditor({ initial }: { initial: OfflineNote }) {
  const { user } = useAuth()
  const epoch = offlineWriteEpoch()
  const queries = useQueryClient()
  const [note, setNote] = useState(initial)
  const noteRef = useRef(initial)
  const expected = useRef<string | null>(offlineNoteStamp(initial))
  const stored = useRef(true)
  const writing = useRef(false)
  const [deviceSaved, setDeviceSaved] = useState(true)
  const [localConflict, setLocalConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [conflict, setConflict] = useState<string>()

  function adopt(value: OfflineNote, stamp: string | null) {
    noteRef.current = value; expected.current = stamp; stored.current = true
    setNote(value); setDeviceSaved(true); setLocalConflict(false)
  }
  useEffect(() => {
    if (!user) return
    const read = () => {
      if (writing.current) return
      try {
        const latest = loadOfflineData(user).notes.find(item => item.slug === initial.slug && item.version === initial.version)
        const stamp = offlineNoteStamp(latest)
        if (stamp === expected.current) return
        if (!stored.current) { setLocalConflict(true); setNotice('This draft changed in another screen. Copy any unsaved text before loading it.'); return }
        if (latest) adopt(latest, stamp)
        else { expected.current = null; if (noteRef.current.dirty) { setLocalConflict(true); setNotice('The device draft was removed in another screen. Copy your text before reloading.')} }
      } catch { setNotice('Device notes could not be read. Your text is preserved on this screen.') }
    }
    read()
    return subscribeOfflineChanges(read)
  }, [user, initial.slug, initial.version])
  useEffect(() => {
    if (noteRef.current.dirty || !stored.current) return
    // Account data may arrive after this editor first mounted with an empty note.
    if (user) {
      try {
        const latest = loadOfflineData(user).notes.find(item => item.slug === initial.slug && item.version === initial.version)
        adopt(latest ?? initial, offlineNoteStamp(latest))
      } catch { /* Preserve the visible note when storage cannot be read. */ }
    }
  }, [user, initial.notes, initial.serverNotes, initial.version, initial.slug])

  function edit(value: string) {
    if (!user || localConflict) return
    const next = { ...noteRef.current, notes: value, dirty: true, updatedAt: new Date().toISOString() }
    noteRef.current = next; setNote(next); setConflict(undefined)
    const previousExpected = expected.current
    writing.current = true
    try {
      saveOfflineNote(user, next, previousExpected, epoch)
      expected.current = offlineNoteStamp(next); stored.current = true
      setDeviceSaved(true); setNotice('Saved on this device.')
    } catch (error) {
      expected.current = previousExpected
      stored.current = false; setDeviceSaved(false)
      if (error instanceof OfflineDraftChanged) { setLocalConflict(true); setNotice(error.message) }
      else setNotice('Device storage is unavailable. Keep this screen open and copy your notes before leaving.')
    } finally { writing.current = false }
  }
  function reloadDraft() {
    if (!user) return
    try {
      const latest = loadOfflineData(user).notes.find(item => item.slug === initial.slug && item.version === initial.version)
      adopt(latest ?? { ...initial, notes: '', dirty: false }, offlineNoteStamp(latest)); setNotice('Loaded the latest device copy.')
    } catch { setNotice('The saved draft could not be read.') }
  }
  async function sync(replaceExpected?: string) {
    if (!user || busy || localConflict) return
    setBusy(true); setNotice('')
    try {
      const result = await syncOfflineNote(user, noteRef.current, replaceExpected, expected.current)
      if (result.kind === 'conflict') { setConflict(result.accountNotes); setNotice('Your account notes changed. Review them before replacing.') }
      else {
        updateProgress(queries, result.progress)
        setConflict(undefined)
        if (result.deviceConflict) { setNotice('Account synced; a newer device draft was kept.'); reloadDraft() }
        else {
          adopt(result.note, result.deviceSaved ? offlineNoteStamp(result.note) : expected.current)
          stored.current = result.deviceSaved; setDeviceSaved(result.deviceSaved)
          setNotice(result.deviceSaved ? 'Synced to your account.' : 'Saved to account. Device storage is unavailable.')
        }
      }
    } catch (error) {
      if (error instanceof OfflineDraftChanged) { setLocalConflict(true); setNotice(error.message) }
      else setNotice(error instanceof Error && (error.message.startsWith('This lesson has changed') || error.message.startsWith('Your session ended') || error.message.startsWith('Account sync is not available yet')) ? error.message : deviceSaved ? 'Could not sync. Your draft stays on this device.' : 'Could not sync. Keep this screen open and copy your notes.')
    } finally { setBusy(false) }
  }
  return <View style={styles.field}>
    <Field label="Personal notes" multiline maxLength={20000} value={note.notes} editable={!busy && !localConflict} onChangeText={edit} />
    <Button compact label={busy ? 'Syncing…' : 'Sync notes to account'} secondary disabled={busy || !note.dirty || localConflict} onPress={() => void sync()} />
    {localConflict && <View style={styles.field}>
      <Text selectable style={styles.text}>{note.notes}</Text>
      <Button compact secondary label="Load saved device draft" onPress={reloadDraft} />
    </View>}
    {conflict !== undefined && <View style={styles.card}>
      <Text style={styles.heading}>Current account notes</Text>
      <Text selectable style={styles.text}>{conflict || 'No account note.'}</Text>
      <Button compact label="Replace with this draft" disabled={busy || localConflict} onPress={() => void sync(conflict)} />
    </View>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
  </View>
}
