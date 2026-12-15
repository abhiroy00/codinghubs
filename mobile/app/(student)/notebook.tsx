import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { AppHeader } from '../../src/app-header'
import { usingDemoSession } from '../../src/api'
import { ExploreChip } from '../../src/ExploreControls'
import { Icon } from '../../src/icons'
import { allVideoBookmarks, allVideoNotes, deleteVideoBookmark, deleteVideoNote, progress, type VideoBookmark, type VideoNote } from '../../src/learning'
import { useAuth } from '../../src/auth'
import { Button, colors, fonts, Screen, Status, styles } from '../../src/ui'

type Kind = 'notes' | 'bookmarks'

export default function LearningNotebook() {
  const router = useRouter()
  const params = useLocalSearchParams<{ kind?: string }>()
  const { user } = useAuth()
  const queries = useQueryClient()
  const [kind, setKind] = useState<Kind>(params.kind === 'bookmarks' ? 'bookmarks' : 'notes')
  const [search, setSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState('')
  const [ordering, setOrdering] = useState<'latest' | 'oldest'>('latest')
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const demo = usingDemoSession() || !user
  const notes = useQuery({ queryKey: ['video-notes-all', user?.id], queryFn: allVideoNotes, enabled: !demo && kind === 'notes' })
  const bookmarks = useQuery({ queryKey: ['video-bookmarks-all', user?.id], queryFn: allVideoBookmarks, enabled: !demo && kind === 'bookmarks' })
  const query = kind === 'notes' ? notes : bookmarks
  const filteredRows = kind === 'notes'
    ? (notes.data ?? []).filter(row => [row.content, row.video.title, row.course.title, row.module?.title ?? ''].join(' ').toLocaleLowerCase('en-IN').includes(search.trim().toLocaleLowerCase('en-IN')))
    : (bookmarks.data ?? []).filter(row => [row.title, row.description, row.video.title, row.course.title, row.module?.title ?? ''].join(' ').toLocaleLowerCase('en-IN').includes(search.trim().toLocaleLowerCase('en-IN')))
  const courseOptions = [...new Map(filteredRows.map(row => [row.course.slug, row.course.title])).entries()]
  const rows = filteredRows.filter(row => !courseFilter || row.course.slug === courseFilter).sort((a, b) => kind === 'notes'
    ? ordering === 'latest' ? b.updated_at.localeCompare(a.updated_at) : a.updated_at.localeCompare(b.updated_at)
    : a.course.title.localeCompare(b.course.title) || a.video.position - b.video.position || a.timestamp_seconds - b.timestamp_seconds)

  function openAt(row: VideoNote | VideoBookmark) {
    router.push({ pathname: '/series/[course]', params: { course: row.course.slug, episode: String(row.video.id), t: String(row.timestamp_seconds) } })
  }

  async function removeRow(row: VideoNote | VideoBookmark) {
    setFailure(''); setNotice('')
    try {
      if (kind === 'notes') {
        await deleteVideoNote(row.id)
        queries.setQueryData<VideoNote[]>(['video-notes-all', user?.id], all => (all ?? []).filter(item => item.id !== row.id))
        queries.setQueryData<VideoNote[]>(['video-notes', row.video.id], all => (all ?? []).filter(item => item.id !== row.id))
      } else {
        await deleteVideoBookmark(row.id)
        queries.setQueryData<VideoBookmark[]>(['video-bookmarks-all', user?.id], all => (all ?? []).filter(item => item.id !== row.id))
        queries.setQueryData<VideoBookmark[]>(['video-bookmarks', row.video.id], all => (all ?? []).filter(item => item.id !== row.id))
      }
      setNotice(kind === 'notes' ? 'Note deleted.' : 'Bookmark deleted.')
    } catch { setFailure('Could not delete this item. Check your connection and retry.') }
  }

  return <Screen compact topInset>
    <AppHeader compact />
    <View style={s.header}>
      <View style={{ flex: 1, gap: 3 }}><Text style={s.title} accessibilityRole="header">My Learning Notebook</Text>
        <Text style={s.muted}>Video notes and saved moments, across your courses.</Text></View>
      <Icon name="auto_stories" size={24} color={colors.blue} />
    </View>
    <View style={s.tabs}>
      <ExploreChip label="Notes" active={kind === 'notes'} onPress={() => { setKind('notes'); setCourseFilter(''); setNotice(''); setFailure('') }} />
      <ExploreChip label="Bookmarks" active={kind === 'bookmarks'} onPress={() => { setKind('bookmarks'); setCourseFilter(''); setNotice(''); setFailure('') }} />
    </View>
    {demo ? <View style={styles.card}>
      <Text style={styles.heading}>Sign in to sync your notebook</Text>
      <Text style={styles.muted}>Video notes and bookmarks are saved privately to your LMS account.</Text>
      <Button compact label="Sign in to LMS" onPress={() => router.push('/lms-sign-in')} />
    </View> : <>
      <View style={s.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput accessibilityLabel={`Search ${kind}`} value={search} onChangeText={setSearch} placeholder={`Search ${kind}, courses and videos`}
          placeholderTextColor={colors.muted} style={s.input} />
        {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} style={s.clear}><Icon name="close" size={18} /></Pressable>}
      </View>
      <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
      {!!notice && <Text accessibilityRole="status" style={s.notice}>{notice}</Text>}
      {!!failure && <Text accessibilityRole="alert" style={styles.error}>{failure}</Text>}
      {!!courseOptions.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
        <ExploreChip label="All courses" active={!courseFilter} onPress={() => setCourseFilter('')} />
        {courseOptions.map(([slug, title]) => <ExploreChip key={slug} label={title} active={courseFilter === slug} onPress={() => setCourseFilter(slug)} />)}
      </ScrollView>}
      {kind === 'notes' && <View style={s.sort}>
        <Text style={s.muted}>Sort notes</Text>
        <ExploreChip label="Latest first" active={ordering === 'latest'} onPress={() => setOrdering('latest')} />
        <ExploreChip label="Oldest first" active={ordering === 'oldest'} onPress={() => setOrdering('oldest')} />
      </View>}
      <Text style={s.muted}>{rows.length} {kind === 'notes' ? (rows.length === 1 ? 'note' : 'notes') : (rows.length === 1 ? 'bookmark' : 'bookmarks')}</Text>
      {rows.length ? <ScrollView contentContainerStyle={s.list}>
        {rows.map(row => <View key={`${kind}-${row.id}`} style={s.item}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${row.video.title} at ${formatTime(row.timestamp_seconds)}`} onPress={() => openAt(row)} style={{ flex: 1, gap: 5 }}>
            <Text style={s.course}>{row.course.title}</Text>
            {row.module && <Text style={s.meta}>Module {row.module.number}: {row.module.title}</Text>}
            <Text style={s.video} numberOfLines={2}>{row.video.title}</Text>
            <Text style={s.time}>{formatTime(row.timestamp_seconds)} · Open at this moment</Text>
            <Text selectable style={s.content} numberOfLines={kind === 'notes' ? 5 : 3}>{kind === 'notes' ? (row as VideoNote).content : (row as VideoBookmark).title}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${kind === 'notes' ? 'note' : 'bookmark'}`} onPress={() => void removeRow(row)} style={s.delete}>
            <Icon name="close" size={18} color={colors.muted} />
          </Pressable>
        </View>)}
      </ScrollView> : !query.isPending && <View style={styles.card}>
        <Text style={styles.heading}>{search ? `No ${kind} match that search` : kind === 'notes' ? 'Your notebook is empty' : 'No saved bookmarks yet'}</Text>
        <Text style={styles.muted}>{kind === 'notes' ? 'Write a timestamped note while watching a video and it will appear here.' : 'Save a moment from a course video to find it here.'}</Text>
        <Button compact label="Browse my courses" onPress={() => router.push('/courses')} />
      </View>}
      {kind === 'bookmarks' && <BookmarkedLessons router={router} />}
    </>}
  </Screen>
}

/** Lessons saved from the written course syllabus, separate from timestamped video bookmarks. */
function BookmarkedLessons({ router }: { router: ReturnType<typeof useRouter> }) {
  const { user } = useAuth()
  const lessons = useQuery({ queryKey: ['progress-all', user?.id], queryFn: progress })
  const rows = (lessons.data ?? []).filter(row => row.bookmark)
  return <View style={[styles.card, { marginTop: 4 }]}>
    <Text style={styles.heading} accessibilityRole="header">Bookmarked lessons</Text>
    <Text style={styles.muted}>Lessons you saved from the written course syllabus.</Text>
    <Status pending={lessons.isPending} error={lessons.error} retry={() => void lessons.refetch()} />
    {lessons.data && (rows.length ? rows.map(row => <View key={row.slug} style={styles.listRow}>
      <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }]}>{row.title}</Text>
      <Text style={styles.muted}>{row.course?.title ?? 'Learning path'}</Text>
      {row.course?.slug ? <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: row.course!.slug, lesson: row.slug } })}>
        <Text style={styles.linkText}>Open bookmarked lesson</Text>
      </Pressable> : null}
    </View>) : <Text style={styles.muted}>No bookmarked lessons yet.</Text>)}
  </View>
}

function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  const parts = [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
  return (parts[0] ? parts : parts.slice(1)).map((part, index) => index ? String(part).padStart(2, '0') : String(part)).join(':')
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 21, lineHeight: 28 },
  muted: { color: colors.muted, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  tabs: { flexDirection: 'row', gap: 8 },
  sort: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, color: colors.ink, fontFamily: fonts.sans, fontSize: 13 },
  clear: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 10, paddingBottom: 20 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  course: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 11 },
  meta: { color: colors.muted, fontFamily: fonts.sans, fontSize: 10, lineHeight: 15 },
  video: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18 },
  time: { color: colors.blue, fontFamily: fonts.sansMedium, fontSize: 11 },
  content: { color: colors.ink, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  delete: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  notice: { color: '#16704B', fontFamily: fonts.sansMedium, fontSize: 12 },
})
