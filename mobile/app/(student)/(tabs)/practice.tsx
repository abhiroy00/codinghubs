import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Text, View } from 'react-native'
import { api, type Page } from '../../../src/api'
import { AppHeader } from '../../../src/app-header'
import { Icon } from '../../../src/icons'
import { catalog, curriculum, progress } from '../../../src/learning'
import { nextPractice, publishedLessons, revisionAttempt, type PracticeAttempt } from '../../../src/learning-workspace'
import { WorkspaceTabs } from '../../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, Screen, Status, colors, styles } from '../../../src/ui'

type PublishedLesson = ReturnType<typeof publishedLessons>[number]
const modes = [{ value: 'daily' as const, label: 'Daily practice' }, { value: 'revision' as const, label: 'Revision' }]

function RevisionQueue({ course, lessons }: { course: string; lessons: PublishedLesson[] }) {
  const [page, setPage] = useState(0)
  const router = useRouter()
  const queries = useQueryClient()
  const rows = lessons.slice(page * 8, (page + 1) * 8)
  const history = useQueries({ queries: rows.map(lesson => ({
    queryKey: ['practice-history', course, lesson.slug],
    queryFn: () => api<Page<PracticeAttempt>>(`/learning/concepts/${encodeURIComponent(lesson.slug)}/quiz-attempts/?page=1`),
    staleTime: 0,
  })) })
  useFocusEffect(useCallback(() => { void queries.invalidateQueries({ queryKey: ['practice-history'] }) }, [queries]))
  const pending = history.some(query => query.isPending)
  const error = history.find(query => query.error)?.error
  const revisions = rows.flatMap((lesson, index) => {
    const attempt = revisionAttempt(history[index]?.data?.results ?? [])
    return attempt ? [{ lesson, attempt }] : []
  })
  return <View style={{ gap: 12 }}>
    <Text style={styles.muted}>Retake a quiz to review its explanations.</Text>
    <Status pending={pending} error={error} retry={() => { history.forEach(query => { void query.refetch() }) }} />
    {revisions.map(({ lesson, attempt }) => <View key={lesson.slug} style={styles.card}>
      <Text style={styles.muted}>Last quiz · {attempt.score}%</Text><Text style={styles.heading}>{lesson.title}</Text>
      <Button label="Review & retry" onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson: lesson.slug, part: 'assessment', tab: 'learn' } })} />
    </View>)}
    {!pending && !error && !revisions.length && <View style={styles.card}><Icon name="check_circle" color={colors.blue} size={28} />
      <Text style={styles.heading}>Nothing to revise here</Text><Text style={styles.muted}>Attempt a lesson quiz to build your revision list.</Text></View>}
    {lessons.length > 8 && <View style={styles.row}>
      <Button label="Previous" secondary disabled={page === 0} onPress={() => setPage(value => value - 1)} />
      <Button label="Next lessons" secondary disabled={(page + 1) * 8 >= lessons.length} onPress={() => setPage(value => value + 1)} />
    </View>}
  </View>
}

export default function PracticeScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ course?: string }>()
  const [courseSlug, setCourseSlug] = useState(params.course ?? '')
  const [mode, setMode] = useState<'daily' | 'revision'>('daily')
  useLearningRefresh()
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  const ready = (courses.data ?? []).filter(course => (course.can_study ?? !course.requires_enrollment) && course.published_count > 0)
  const current = ready.find(course => course.slug === courseSlug) ?? ready[0]
  const outline = useQuery({ queryKey: ['curriculum', current?.slug], queryFn: () => curriculum(current!.slug), enabled: !!current })
  const lessons = publishedLessons(outline.data ?? [])
  const next = nextPractice(outline.data ?? [], saved.data ?? [])
  const open = (lesson: string, part: 'practice' | 'assessment') => current && router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: current.slug, lesson, part, tab: 'learn' } })
  return <Screen topInset bottomInset={false}>
    <AppHeader compact />
    <Text accessibilityRole="header" style={styles.title}>Practice</Text>
    <WorkspaceTabs items={modes} value={mode} onChange={setMode} />
    <Status pending={courses.isPending} error={courses.error} retry={() => void courses.refetch()} />
    {ready.length > 0 && <WorkspaceTabs items={ready.map(course => ({ value: course.slug, label: course.title }))} value={current?.slug ?? ''} onChange={setCourseSlug} />}
    {!courses.isPending && !courses.error && ready.length === 0 && <View style={styles.card}>
      <Icon name="code" color={colors.blue} size={32} /><Text style={styles.heading}>Practice is on its way</Text>
      <Text style={styles.muted}>Published written lessons bring code practice and quizzes here.</Text>
      <Button label="Explore courses" onPress={() => router.push('/catalog')} />
    </View>}
    {current && <>
      <Status pending={outline.isPending} error={outline.error} retry={() => void outline.refetch()} />
      {outline.data && (mode === 'revision' ? <RevisionQueue key={current.slug} course={current.slug} lessons={lessons} /> : <>
        <Status error={saved.error} retry={() => void saved.refetch()} />
        {next && <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: colors.blue }]}>
          <Text style={styles.muted}>Your next session</Text><Text style={styles.heading}>{next.title}</Text>
          <Text style={styles.muted}>{next.module}</Text>
          <Button label="Start practice" onPress={() => open(next.slug, 'practice')} />
          <Button label="Take lesson quiz" secondary onPress={() => open(next.slug, 'assessment')} />
        </View>}
        {lessons.map((lesson, index) => <View key={lesson.slug} style={styles.card}>
          <Text style={styles.muted}>{String(index + 1).padStart(2, '0')} · {lesson.module}</Text>
          <Text style={styles.heading}>{lesson.title}</Text>
          <Button label="Open practice" secondary compact onPress={() => open(lesson.slug, 'practice')} />
        </View>)}
      </>)}
    </>}
    <Button label="Projects & submissions" secondary onPress={() => router.push('/projects')} />
  </Screen>
}
