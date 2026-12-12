import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { useAuth } from '../../src/auth'
import { OfflineNoteEditor } from '../../src/offline-note-editor'
import type { OfflineNote, OfflineResource, OfflineState } from '../../src/offline-model'
import { loadOfflineData, offlineWriteEpoch, openOfflineResource, removeOfflineNote, removeOfflineResource, saveSampleOfflinePdf, subscribeOfflineChanges } from '../../src/offline-store'
import { Reveal } from '../../src/reveal'
import { Button, Screen, styles } from '../../src/ui'

function SavedNote({ note, remove }: { note: OfflineNote; remove: () => void }) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.heading}>{note.title}</Text>
    <Text style={styles.muted}>Version {note.version} · {note.dirty ? 'Device draft' : 'Synced note'}</Text>
    {editing ? <OfflineNoteEditor initial={note} /> : <Text selectable style={styles.text}>{note.notes || 'No notes yet.'}</Text>}
    <View style={styles.row}>
      <Button compact secondary label={editing ? 'Close editor' : 'Edit note'} onPress={() => setEditing(value => !value)} />
      <Button compact secondary label={confirming ? 'Confirm remove draft' : 'Remove device copy'}
        onPress={() => { if (note.dirty && !confirming) setConfirming(true); else remove() }} />
    </View>
  </View>
}

export default function DownloadsScreen() {
  const { user } = useAuth()
  const epoch = offlineWriteEpoch()
  const [data, setData] = useState<OfflineState>()
  const [notice, setNotice] = useState('')
  const [opening, setOpening] = useState('')
  useEffect(() => {
    const read = () => {
      if (!user) { setData(undefined); return }
      try { setData(loadOfflineData(user)) }
      catch { setNotice('Saved data could not be read. Existing files have been preserved.') }
    }
    read()
    return subscribeOfflineChanges(read)
  }, [user])

  async function open(item: OfflineResource) {
    if (!user || opening) return
    setOpening(item.id); setNotice('')
    try { await openOfflineResource(user, item) }
    catch (error) { setNotice(error instanceof Error ? error.message : 'The PDF could not be opened.') }
    finally { setOpening('') }
  }
  function action(callback: () => void) {
    try { callback(); setNotice('') }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Device storage is unavailable.') }
  }
  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Downloads</Text>
        <Text style={styles.sectionSubtitle}>Your notes and saved PDFs. Device copies are removed on sign out.</Text>
      </View>
    </Reveal>
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text>}
    <Text accessibilityRole="header" style={styles.heading}>Notes</Text>
    {data?.notes.length === 0 && <Text style={styles.muted}>Notes saved in lessons appear here.</Text>}
    {user && data?.notes.map(note => <SavedNote key={`${note.slug}-${note.version}`} note={note}
      remove={() => action(() => removeOfflineNote(user, note.slug, note.version, epoch))} />)}
    <Text accessibilityRole="header" style={styles.heading}>PDF resources</Text>
    {data?.resources.length === 0 && <Text style={styles.muted}>Save a PDF from lesson resources to read it offline.</Text>}
    {data?.resources.map(item => <View key={item.id} style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>{item.title}</Text>
      <Text style={styles.muted}>{Math.max(1, Math.round(item.bytes / 1024))} KB{item.sample ? ' · Demo PDF' : ''}</Text>
      <Button compact label={opening === item.id ? 'Opening…' : 'Open PDF'} disabled={!!opening} onPress={() => void open(item)} />
      <Button compact label="Remove download" secondary disabled={!!opening} onPress={() => user && action(() => removeOfflineResource(user, item.id, epoch))} />
    </View>)}
    {user && user.id < 0 && <Button secondary label="Save sample lesson PDF" onPress={() => action(() => { saveSampleOfflinePdf(user, epoch) })} />}
  </Screen>
}
