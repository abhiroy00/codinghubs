import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { change, errorMessage } from './api'
import { useAuth } from './auth'
import type { Lesson, Progress } from './learning'
import { updateProgress } from './LessonAssessment'
import { OfflineNoteEditor } from './offline-note-editor'
import { offlineNoteStamp, type OfflineNote } from './offline-model'
import { loadOfflineData, offlineWriteEpoch, saveOfflineNote } from './offline-store'
import { Button, styles } from './ui'

export function LessonNotes({ lesson, current, ready }: { lesson: Lesson; current?: Progress; ready: boolean }) {
  const { user } = useAuth()
  const epoch = offlineWriteEpoch()
  const [initial, setInitial] = useState<OfflineNote>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const queries = useQueryClient()
  useEffect(() => {
    if (!user || lesson.preview) return
    try {
      const local = loadOfflineData(user).notes.find(item => item.slug === lesson.slug && item.version === lesson.version)
      const snapshot: OfflineNote = local?.dirty || (!ready && local) ? local : {
        slug: lesson.slug, title: lesson.title, version: lesson.version, notes: current?.notes ?? '',
        serverNotes: current?.notes ?? '', dirty: false, updatedAt: new Date().toISOString(),
      }
      if (ready || local) saveOfflineNote(user, snapshot, offlineNoteStamp(local), epoch)
      setInitial(snapshot)
    } catch { setNotice('Saved notes could not be read. Existing device data has been preserved.') }
  }, [user, lesson.slug, lesson.title, lesson.version, lesson.preview, current?.notes, ready, epoch])

  async function bookmark() {
    if (!ready || busy || lesson.preview) return
    setBusy(true); setNotice('')
    try {
      const data = await change<Progress>(`/learning/concepts/${encodeURIComponent(lesson.slug)}/progress/`, 'PATCH', {
        version: lesson.version, bookmark: !current?.bookmark,
      })
      updateProgress(queries, data)
      setNotice('Bookmark updated.')
    } catch (error) { setNotice(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>Notes</Text>
    <Button compact label={current?.bookmark ? 'Remove bookmark' : 'Bookmark lesson'} secondary disabled={busy || !ready || lesson.preview}
      onPress={() => void bookmark()} />
    {initial && !lesson.preview && <OfflineNoteEditor key={`${lesson.slug}-${lesson.version}`} initial={initial} />}
    <Text style={styles.muted}>Available in Downloads. Device copies are removed on sign out.</Text>
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
  </View>
}
