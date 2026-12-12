import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { api, type Page } from '../../../src/api'
import { AppHeader } from '../../../src/app-header'
import { Icon } from '../../../src/icons'
import { catalog, curriculum, progress } from '../../../src/learning'
import { nextPractice, publishedLessons, revisionAttempt, type PracticeAttempt } from '../../../src/learning-workspace'
import { WorkspaceTabs } from '../../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { CredButton, cred } from '../../../src/cred-theme'
import { Screen, Status, colors, fonts, styles } from '../../../src/ui'

type PublishedLesson = ReturnType<typeof publishedLessons>[number]
const modes = [
  { value: 'daily' as const, label: 'Daily practice' },
  { value: 'revision' as const, label: 'Revision' },
  { value: 'lab' as const, label: 'Coding lab' },
]
const modeDescriptions = {
  daily: 'Build a steady habit with one focused lesson challenge.',
  revision: 'Review earlier quiz attempts and practise the topics again.',
  lab: 'Solve coding questions and test your ideas in the practice lab.',
}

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
    <Text style={s.bodyCopy}>Retake a quiz to review its explanations.</Text>
    <Status pending={pending} error={error} retry={() => { history.forEach(query => { void query.refetch() }) }} />
    {revisions.map(({ lesson, attempt }) => <View key={lesson.slug} style={s.revisionCard}>
      <Text style={s.bodyCopy}>Last quiz · {attempt.score}%</Text><Text style={s.sectionHeading}>{lesson.title}</Text>
      <CredButton label="Review & retry" onPress={() => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson: lesson.slug, part: 'assessment', tab: 'learn' } })} />
    </View>)}
    {!pending && !error && !revisions.length && <View style={s.revisionCard}><Icon name="check_circle" color={cred.success} size={28} />
      <Text style={s.sectionHeading}>Nothing to revise here</Text><Text style={s.bodyCopy}>Attempt a lesson quiz to build your revision list.</Text></View>}
    {lessons.length > 8 && <View style={styles.row}>
      <CredButton label="Previous" secondary disabled={page === 0} onPress={() => setPage(value => value - 1)} />
      <CredButton label="Next lessons" secondary disabled={(page + 1) * 8 >= lessons.length} onPress={() => setPage(value => value + 1)} />
    </View>}
  </View>
}

export default function PracticeScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ course?: string }>()
  const [courseSlug, setCourseSlug] = useState(params.course ?? '')
  const [mode, setMode] = useState<'daily' | 'revision' | 'lab'>('daily')
  useLearningRefresh()
  const courses = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  const ready = (courses.data ?? []).filter(course => (course.can_study ?? !course.requires_enrollment) && course.published_count > 0)
  const current = ready.find(course => course.slug === courseSlug) ?? ready[0]
  const outline = useQuery({ queryKey: ['curriculum', current?.slug], queryFn: () => curriculum(current!.slug), enabled: !!current })
  const lessons = publishedLessons(outline.data ?? [])
  const next = nextPractice(outline.data ?? [], saved.data ?? [])
  const completedCount = lessons.filter(lesson => saved.data?.some(row => row.slug === lesson.slug && row.completed)).length
  const practicePercent = lessons.length ? Math.round(completedCount / lessons.length * 100) : 0
  const open = (lesson: string, part: 'practice' | 'assessment') => current && router.push({ pathname: '/lesson/[course]/[lesson]', params: { course: current.slug, lesson, part, tab: 'learn' } })
  return <Screen topInset bottomInset={false}>
    <AppHeader compact />
    <View style={s.headingBlock}>
      <Text accessibilityRole="header" style={s.title}>Practice</Text>
      <Text style={s.subtitle}>Build confidence by practising what you learn.</Text>
    </View>
    <WorkspaceTabs items={modes} value={mode} onChange={setMode} tone="cred" />
    <View style={s.modeIntro}>
      <View style={s.modeIcon}><Icon name={mode === 'lab' ? 'code' : mode === 'revision' ? 'refresh' : 'bolt'} color={colors.brand} size={19} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.modeTitle}>{modes.find(item => item.value === mode)?.label}</Text>
        <Text style={s.sectionCopy}>{modeDescriptions[mode]}</Text>
      </View>
    </View>
    {mode !== 'lab' && <Status pending={courses.isPending} error={courses.error} retry={() => void courses.refetch()} />}
    {mode !== 'lab' && ready.length > 0 && <View style={s.coursePicker}>
      <Text style={s.pickerLabel}>Choose a course</Text>
      <WorkspaceTabs items={ready.map(course => ({ value: course.slug, label: course.title }))} value={current?.slug ?? ''} onChange={setCourseSlug} tone="cred" />
    </View>}
    {mode === 'lab' && <View style={s.labCard}>
      <View style={s.labIcon}><Icon name="code" color={colors.brand} size={23} /></View>
      <Text style={s.labEyebrow}>FROM THE CODING HUBS WEBSITE</Text>
      <Text style={s.labTitle}>Coding practice, all in one place</Text>
      <Text style={s.bodyCopy}>Work through JavaScript problems, try your code against test cases, reveal hints and compare with a reference solution. The lab opens inside the app and always loads the latest website content.</Text>
      <View style={s.labFeatures}>
        <Text style={s.labFeature}>01  Practice questions</Text><Text style={s.labFeature}>02  Code editor + tests</Text>
        <Text style={s.labFeature}>03  Hints & solutions</Text>
      </View>
      <CredButton label="Open coding practice" onPress={() => router.push({ pathname: '/web', params: { url: 'https://codinghubs.in/visual-lab/?tab=practice' } })} />
    </View>}
    {mode !== 'lab' && !courses.isPending && !courses.error && ready.length === 0 && <View style={s.emptyCard}>
      <Icon name="code" color={cred.steel} size={32} /><Text style={s.sectionHeading}>Practice is on its way</Text>
      <Text style={s.bodyCopy}>Published written lessons bring code practice and quizzes here.</Text>
      <CredButton label="Explore courses" onPress={() => router.push('/catalog')} />
    </View>}
    {mode !== 'lab' && current && <>
      <Status pending={outline.isPending} error={outline.error} retry={() => void outline.refetch()} />
      {outline.data && (mode === 'revision' ? <RevisionQueue key={current.slug} course={current.slug} lessons={lessons} /> : <>
        <Status error={saved.error} retry={() => void saved.refetch()} />
        {!!lessons.length && <View style={s.progressSummary}>
          <View style={s.progressSummaryTop}><Text style={s.sectionHeading}>Practice progress</Text><Text style={s.progressText}>{practicePercent}%</Text></View>
          <View style={s.progressTrack}><View style={[s.progressFill, { width: `${practicePercent}%` }]} /></View>
          <Text style={s.sectionCopy}>{completedCount} of {lessons.length} lessons completed</Text>
        </View>}
        {next && <View style={s.nextCard}>
          <View style={s.nextTop}><View style={s.nextBadge}><Icon name="auto_awesome" color={cred.plum} size={16} /><Text style={s.nextBadgeText}>UP NEXT</Text></View>
            <Text style={s.nextModule}>{next.module}</Text></View>
          <Text style={s.nextTitle}>{next.title}</Text>
          <Text style={s.nextCopy}>One focused lesson, then a quick challenge to check your understanding.</Text>
          <CredButton label="Start this practice" onPress={() => open(next.slug, 'practice')} />
          <CredButton label="Take the lesson quiz" secondary compact onPress={() => open(next.slug, 'assessment')} />
        </View>}
        <View style={s.sectionTitle}><View><Text style={s.sectionHeading}>Practice playlist</Text><Text style={s.sectionCopy}>{lessons.length} lessons ready to explore</Text></View>
          <View style={s.countBadge}><Text style={s.countText}>{lessons.length}</Text></View></View>
        {lessons.map((lesson, index) => {
          const done = !!saved.data?.find(row => row.slug === lesson.slug)?.completed
          return <View key={lesson.slug} style={s.lessonCard}>
            <View style={[s.lessonNumber, done && s.lessonDone]}><Text style={[s.lessonNumberText, done && s.lessonNumberDone]}>{done ? '✓' : String(index + 1).padStart(2, '0')}</Text></View>
            <View style={s.lessonBody}><Text style={s.lessonModule}>{lesson.module}</Text><Text style={s.lessonTitle} numberOfLines={2}>{lesson.title}</Text>
              <Text style={[s.lessonState, done && s.lessonStateDone]}>{done ? 'Practised · revisit anytime' : lesson.slug === next?.slug ? 'Ready when you are' : 'Practice available'}</Text>
            </View>
            <CredButton compact secondary label="Open" onPress={() => open(lesson.slug, 'practice')} />
          </View>
        })}
        {!lessons.length && <View style={s.emptyCard}><Icon name="auto_stories" color={cred.steel} size={26} /><Text style={s.emptyTitle}>Your practice list is warming up</Text><Text style={s.bodyCopy}>Published lesson challenges will show up here as soon as they are ready.</Text></View>}
      </>)}
    </>}
    <View style={s.projectLink}><View style={s.projectIcon}><Icon name="code" color={colors.brand} size={20} /></View>
      <View style={{ flex: 1, gap: 2 }}><Text style={s.projectTitle}>Build beyond the lesson</Text><Text style={s.sectionCopy}>Try a project and show what you can make.</Text></View>
      <CredButton compact secondary label="Projects" onPress={() => router.push('/projects')} />
    </View>
  </Screen>
}

const s = StyleSheet.create({
  headingBlock: { gap: 2 },
  title: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 29, lineHeight: 36, letterSpacing: -.8 },
  subtitle: { color: cred.muted, fontFamily: fonts.sans, fontSize: 13, lineHeight: 19 },
  modeIntro: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  modeIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueTint },
  modeTitle: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18 },
  coursePicker: { gap: 4 },
  pickerLabel: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18 },
  progressSummary: { gap: 8, padding: 13, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  progressSummaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  progressText: { color: colors.blue, fontFamily: fonts.sansSemiBold, fontSize: 13 },
  progressTrack: { height: 6, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.blue },
  nextCard: { padding: 14, gap: 9, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  nextTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nextBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, backgroundColor: colors.accentTint },
  nextBadgeText: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 9, letterSpacing: .5 },
  nextModule: { flex: 1, color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 10, textAlign: 'right' },
  nextTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 23 },
  nextCopy: { color: cred.muted, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  sectionHeading: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 17, lineHeight: 23 },
  sectionCopy: { color: cred.muted, fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 },
  countBadge: { minWidth: 28, height: 28, paddingHorizontal: 7, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueTint },
  countText: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  lessonCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  lessonNumber: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  lessonDone: { backgroundColor: '#E8F1ED' },
  lessonNumberText: { color: colors.brand, fontFamily: fonts.sansSemiBold, fontSize: 11 },
  lessonNumberDone: { color: cred.success, fontSize: 17 },
  lessonBody: { flex: 1, minWidth: 0, gap: 2 },
  lessonModule: { color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 9, lineHeight: 14 },
  lessonTitle: { color: colors.ink, fontFamily: fonts.sansSemiBold, fontSize: 12, lineHeight: 17 },
  lessonState: { color: cred.muted, fontFamily: fonts.sans, fontSize: 9, lineHeight: 14 },
  lessonStateDone: { color: cred.success },
  emptyCard: { alignItems: 'flex-start', gap: 8, padding: 16, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  emptyTitle: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 15 },
  bodyCopy: { color: cred.muted, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  revisionCard: { padding: 14, gap: 9, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  projectLink: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  projectIcon: { width: 34, height: 34, borderRadius: 9, backgroundColor: colors.blueTint, alignItems: 'center', justifyContent: 'center' },
  projectTitle: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  labCard: { alignItems: 'flex-start', gap: 10, padding: 16, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  labIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueTint },
  labEyebrow: { color: cred.plum, fontFamily: fonts.sansBold, fontSize: 9, letterSpacing: 1.3 },
  labTitle: { color: cred.plum, fontFamily: fonts.sansSemiBold, fontSize: 19, lineHeight: 25 },
  labFeatures: { alignSelf: 'stretch', gap: 7, padding: 12, borderRadius: 10, backgroundColor: colors.subtle },
  labFeature: { color: colors.ink, fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 17 },
})
