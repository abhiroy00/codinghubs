import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { errorMessage } from './api'
import { ResourceLink } from './LessonPartContent'
import { createVideoBookmark, createVideoNote, deleteVideoBookmark, deleteVideoNote, updateVideoBookmark, updateVideoNote,
  videoBookmarks, videoNotes, videoResources, type Resource, type SeriesVideo, type VideoBookmark, type VideoNote } from './learning'
import { Button, colors, fonts, Status, styles } from './ui'

type Props = { tab: 'notes' | 'bookmarks' | 'resources'; courseSlug: string; video: SeriesVideo; currentTime: number; onSeek: (seconds: number) => void; publicPlayback: boolean; publicResources: Resource[] }
type NoteDraft = { id?: number; timestamp_seconds: number; content: string }
type BookmarkDraft = { id?: number; timestamp_seconds: number; title: string; description: string }

export function VideoWorkspace({ tab, courseSlug, video, currentTime, onSeek, publicPlayback, publicResources }: Props) {
  const queries = useQueryClient()
  const isPrivate = !publicPlayback
  const noteQuery = useQuery({ queryKey: ['video-notes', video.id], queryFn: () => videoNotes(video.id), enabled: isPrivate && tab === 'notes' })
  const bookmarkQuery = useQuery({ queryKey: ['video-bookmarks', video.id], queryFn: () => videoBookmarks(video.id), enabled: isPrivate && tab === 'bookmarks' })
  const resourceQuery = useQuery({ queryKey: ['video-resources', courseSlug], queryFn: () => videoResources(courseSlug), enabled: tab === 'resources' && isPrivate })
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null)
  const [bookmarkDraft, setBookmarkDraft] = useState<BookmarkDraft | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveNote() {
    if (!noteDraft || !noteDraft.content.trim()) return
    setSaving(true); setError(''); setNotice('')
    try {
      const saved = noteDraft.id
        ? await updateVideoNote(noteDraft.id, noteDraft)
        : await createVideoNote(video.id, noteDraft)
      queries.setQueryData<VideoNote[]>(['video-notes', video.id], rows => [saved, ...(rows ?? []).filter(row => row.id !== saved.id)]
        .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds))
      setNoteDraft(null); setNotice('Note saved to your account.')
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setSaving(false) }
  }

  async function saveBookmark() {
    if (!bookmarkDraft || !bookmarkDraft.title.trim()) return
    setSaving(true); setError(''); setNotice('')
    try {
      const saved = bookmarkDraft.id
        ? await updateVideoBookmark(bookmarkDraft.id, bookmarkDraft)
        : await createVideoBookmark(video.id, bookmarkDraft)
      queries.setQueryData<VideoBookmark[]>(['video-bookmarks', video.id], rows => [...(rows ?? []).filter(row => row.id !== saved.id), saved]
        .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds))
      setBookmarkDraft(null); setNotice('Bookmark saved to your account.')
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setSaving(false) }
  }

  async function deleteNote(note: VideoNote) {
    setError(''); setNotice('')
    try {
      await deleteVideoNote(note.id)
      queries.setQueryData<VideoNote[]>(['video-notes', video.id], rows => (rows ?? []).filter(row => row.id !== note.id))
      setNotice('Note deleted.')
    } catch (failure) { setError(errorMessage(failure)) }
  }

  async function deleteBookmark(bookmark: VideoBookmark) {
    setError(''); setNotice('')
    try {
      await deleteVideoBookmark(bookmark.id)
      queries.setQueryData<VideoBookmark[]>(['video-bookmarks', video.id], rows => (rows ?? []).filter(row => row.id !== bookmark.id))
      setNotice('Bookmark deleted.')
    } catch (failure) { setError(errorMessage(failure)) }
  }

  return <View style={s.panel}>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {!!notice && <Text accessibilityRole="status" style={s.notice}>{notice}</Text>}
    {tab === 'notes' && <>
      <View style={s.headingRow}><View style={{ flex: 1, gap: 3 }}>
        <Text accessibilityRole="header" style={styles.heading}>My video notes</Text>
        <Text style={styles.muted}>Notes are timestamped and saved to your account.</Text>
      </View><Button compact label={`Add at ${formatTime(currentTime)}`} onPress={() => {
        setError(''); setNotice(''); setNoteDraft({ timestamp_seconds: Math.floor(currentTime), content: '' })
      }} /></View>
      {noteDraft && <View style={s.editor}>
        <Text style={s.label}>Note at {formatTime(noteDraft.timestamp_seconds)}</Text>
        <TextInput accessibilityLabel="Video note" multiline maxLength={20000} value={noteDraft.content} onChangeText={content => setNoteDraft({ ...noteDraft, content })}
          placeholder="Write a note about this moment" placeholderTextColor={colors.muted} style={[styles.input, s.multiline]} />
        <View style={s.actions}><Button compact label={saving ? 'Saving…' : 'Save note'} disabled={saving || !noteDraft.content.trim()} onPress={() => void saveNote()} />
          <Button compact label="Cancel" secondary disabled={saving} onPress={() => setNoteDraft(null)} /></View>
      </View>}
      <Status pending={noteQuery.isPending} error={noteQuery.error} retry={() => void noteQuery.refetch()} />
      {noteQuery.data?.length ? noteQuery.data.map(note => <View key={note.id} style={s.item}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Jump to note at ${formatTime(note.timestamp_seconds)}`} onPress={() => onSeek(note.timestamp_seconds)}>
          <Text style={s.time}>{formatTime(note.timestamp_seconds)}</Text><Text selectable style={s.itemText}>{note.content}</Text>
        </Pressable>
        <View style={s.actions}><Button compact label="Edit" secondary onPress={() => { setNotice(''); setError(''); setNoteDraft({ id: note.id, timestamp_seconds: note.timestamp_seconds, content: note.content }) }} />
          <Button compact label="Delete" secondary onPress={() => void deleteNote(note)} /></View>
      </View>) : noteQuery.data && !noteDraft ? <Text style={s.muted}>Your notes for this video will appear here.</Text> : null}
    </>}
    {tab === 'bookmarks' && <>
      <View style={s.headingRow}><View style={{ flex: 1, gap: 3 }}>
        <Text accessibilityRole="header" style={styles.heading}>Saved moments</Text>
        <Text style={styles.muted}>Jump back to any point in this video.</Text>
      </View><Button compact label={`Bookmark ${formatTime(currentTime)}`} onPress={() => {
        setError(''); setNotice(''); setBookmarkDraft({ timestamp_seconds: Math.floor(currentTime), title: `Bookmark at ${formatTime(currentTime)}`, description: '' })
      }} /></View>
      {bookmarkDraft && <View style={s.editor}>
        <Text style={s.label}>Title</Text>
        <TextInput accessibilityLabel="Bookmark title" maxLength={150} value={bookmarkDraft.title} onChangeText={title => setBookmarkDraft({ ...bookmarkDraft, title })}
          style={styles.input} />
        <Text style={s.label}>Description</Text>
        <TextInput accessibilityLabel="Bookmark description" multiline maxLength={2000} value={bookmarkDraft.description} onChangeText={description => setBookmarkDraft({ ...bookmarkDraft, description })}
          placeholder="Optional detail" placeholderTextColor={colors.muted} style={[styles.input, s.multilineShort]} />
        <View style={s.actions}><Button compact label={saving ? 'Saving…' : 'Save bookmark'} disabled={saving || !bookmarkDraft.title.trim()} onPress={() => void saveBookmark()} />
          <Button compact label="Cancel" secondary disabled={saving} onPress={() => setBookmarkDraft(null)} /></View>
      </View>}
      <Status pending={bookmarkQuery.isPending} error={bookmarkQuery.error} retry={() => void bookmarkQuery.refetch()} />
      {bookmarkQuery.data?.length ? bookmarkQuery.data.map(bookmark => <View key={bookmark.id} style={s.item}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Jump to ${bookmark.title} at ${formatTime(bookmark.timestamp_seconds)}`} onPress={() => onSeek(bookmark.timestamp_seconds)}>
          <Text style={s.time}>{formatTime(bookmark.timestamp_seconds)}</Text><Text style={s.itemText}>{bookmark.title}</Text>
          {!!bookmark.description && <Text style={s.muted}>{bookmark.description}</Text>}
        </Pressable>
        <View style={s.actions}><Button compact label="Edit" secondary onPress={() => { setNotice(''); setError(''); setBookmarkDraft({ id: bookmark.id, timestamp_seconds: bookmark.timestamp_seconds, title: bookmark.title, description: bookmark.description }) }} />
          <Button compact label="Delete" secondary onPress={() => void deleteBookmark(bookmark)} /></View>
      </View>) : bookmarkQuery.data && !bookmarkDraft ? <Text style={s.muted}>No bookmarks for this video yet.</Text> : null}
    </>}
    {tab === 'resources' && <>
      <Text accessibilityRole="header" style={styles.heading}>Course resources</Text>
      <Text style={styles.muted}>References and practice material from published lessons.</Text>
      {isPrivate ? <>
        <Status pending={resourceQuery.isPending} error={resourceQuery.error} retry={() => void resourceQuery.refetch()} />
        {resourceQuery.data?.map((resource, index) => <View key={`${resource.kind}:${resource.title}:${index}`} style={s.item}>
          <Text style={s.kind}>{resource.kind}</Text><Text style={s.itemText}>{resource.title}</Text>
          {!!resource.lesson && <Text style={s.muted}>{resource.module ? `Module ${resource.module.number}: ${resource.module.title} · ` : ''}{resource.lesson.title}</Text>}
          {!!resource.url && <ResourceLink title="Open resource" url={resource.url} />}
          {!!resource.body && <Text selectable style={[s.itemText, s.code]}>{resource.body}</Text>}
        </View>)}
        {resourceQuery.data && !resourceQuery.data.length && <Text style={s.muted}>No published course resources are attached yet.</Text>}
      </> : <>
        {publicResources.map(resource => <ResourceLink key={resource.url} {...resource} />)}
        {!publicResources.length && <Text style={s.muted}>No extra resources for this course yet.</Text>}
      </>}
    </>}
  </View>
}

function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  const parts = [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
  return (parts[0] ? parts : parts.slice(1)).map((part, index) => index ? String(part).padStart(2, '0') : String(part)).join(':')
}

const s = StyleSheet.create({
  panel: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muted: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
  editor: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.canvas },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.ink },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  multilineShort: { minHeight: 64, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  time: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 12, marginBottom: 3 },
  itemText: { color: colors.ink, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20 },
  kind: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 10, textTransform: 'uppercase' },
  code: { padding: 10, backgroundColor: colors.canvas, fontFamily: 'monospace' },
  notice: { color: '#16704B', fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18 },
})
