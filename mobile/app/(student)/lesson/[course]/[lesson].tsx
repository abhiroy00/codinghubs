import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { api, change, errorMessage } from '../../../../src/api'
import { LessonAssessment, updateProgress } from '../../../../src/LessonAssessment'
import { curriculum, partLabels, progress, type Outline, type Lesson, type Part, type Progress } from '../../../../src/learning'
import { LessonPartContent, ResourceLink } from '../../../../src/LessonPartContent'
import { LessonNotes } from '../../../../src/LessonNotes'
import { LessonDoubts } from '../../../../src/LessonDoubts'
import { publishedLessons, workspaceTab, workspaceTabs } from '../../../../src/learning-workspace'
import { WorkspaceTabs } from '../../../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../../../src/use-learning-refresh'
import { Button, ProgressBar, Screen, Status, styles } from '../../../../src/ui'

const parts = Object.keys(partLabels) as Part[]
const selectedPart = (value?: string) => parts.includes(value as Part) ? value as Part : 'concept'

function LessonContent({ item, current, course, ready, outline, initialTab, initialPart }: {
  item: Lesson; current: Progress | undefined; course: string; ready: boolean; outline?: Outline[]; initialTab?: string; initialPart?: string
}) {
  const [tab, setTab] = useState(() => workspaceTab(initialTab))
  const [part, setPart] = useState<Part>(() => selectedPart(initialPart))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const queries = useQueryClient()
  const router = useRouter()
  useEffect(() => setTab(workspaceTab(initialTab)), [initialTab])
  useEffect(() => setPart(selectedPart(initialPart)), [initialPart])
  const complete = current?.version === item.version ? current.parts : []
  const available = publishedLessons(outline ?? [])
  const all = outline?.flatMap(module => module.chapters.flatMap(chapter => chapter.concepts)) ?? []
  const index = available.findIndex(lesson => lesson.slug === item.slug)
  const previous = index > 0 ? available[index - 1] : undefined
  const next = index >= 0 ? available[index + 1] : undefined
  const openLesson = (slug: string) => router.push({ pathname: '/lesson/[course]/[lesson]', params: { course, lesson: slug } })

  async function mark() {
    if (!ready || item.preview || busy) return
    setBusy(true); setError('')
    try {
      const payload = await change<Progress>(`/learning/concepts/${encodeURIComponent(item.slug)}/progress/`, 'PATCH', {
        version: item.version, parts: complete.includes(part) ? complete.filter(name => name !== part) : [...complete, part],
      })
      updateProgress(queries, payload)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <>
    <Text style={styles.muted}>{item.difficulty} · {item.minutes} min</Text>
    <Text accessibilityRole="header" style={[styles.title, { fontSize: 25, lineHeight: 32 }]}>{item.title}</Text>
    <View style={{ gap: 8 }}><Text style={styles.muted}>{complete.length}/{parts.length} parts complete</Text><ProgressBar completed={complete.length} total={parts.length} /></View>
    <WorkspaceTabs items={workspaceTabs} value={tab} onChange={setTab} />
    {tab === 'learn' && <>
      <WorkspaceTabs items={parts.map(value => ({ value, label: partLabels[value] }))} value={part} onChange={setPart} />
      <LessonPartContent key={part} content={item.content[part]} />
    </>}
    {/* Keep an in-progress quiz/submission mounted while consulting notes or resources. */}
    <View style={tab === 'learn' && part === 'assessment' ? { gap: 16 } : { display: 'none' }}
      accessibilityElementsHidden={tab !== 'learn' || part !== 'assessment'} importantForAccessibility={tab === 'learn' && part === 'assessment' ? 'auto' : 'no-hide-descendants'}>
      <LessonAssessment lesson={item} />
    </View>
    {tab === 'learn' && <>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button label={busy ? 'Saving…' : complete.includes(part) ? 'Mark incomplete' : 'Complete part'}
        disabled={busy || !ready || item.preview} onPress={() => void mark()} />
      <View style={styles.row}>
        {previous && <Button label="Previous lesson" secondary onPress={() => openLesson(previous.slug)} />}
        {next && <Button label="Next lesson" onPress={() => openLesson(next.slug)} />}
      </View>
    </>}
    <View style={tab === 'notes' ? undefined : { display: 'none' }} accessibilityElementsHidden={tab !== 'notes'} importantForAccessibility={tab === 'notes' ? 'auto' : 'no-hide-descendants'}>
      <LessonNotes lesson={item} current={current} ready={ready} />
    </View>
    {tab === 'resources' && <>
      <Text style={styles.text}>{item.seo_description}</Text>
      {!!item.references?.length ? item.references.map(resource => <ResourceLink key={resource.url} {...resource} />)
        : <Text style={styles.muted}>No extra resources for this lesson.</Text>}
      {!!item.outcomes?.length && <View style={styles.card}><Text style={styles.heading}>What you’ll learn</Text>
        {item.outcomes.map(outcome => <Text key={outcome} style={styles.text}>• {outcome}</Text>)}</View>}
      {!!item.prerequisites?.length && <View style={styles.card}><Text style={styles.heading}>Before you begin</Text>
        {item.prerequisites.map(slug => { const lesson = all.find(row => row.slug === slug); return lesson?.available
          ? <Button key={slug} label={lesson.title} secondary onPress={() => openLesson(slug)} />
          : <Text key={slug} style={styles.muted}>{lesson?.title ?? slug}</Text> })}</View>}
    </>}
    {tab === 'doubts' && <>
      <LessonDoubts slug={item.slug} version={item.version} />
      <Button secondary label="Ask AI Tutor about this lesson" onPress={() => router.push({ pathname: '/ai-tutor', params: { course, lesson: item.slug } })} />
    </>}
    <Button label="Course path" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course } })} />
  </>
}

export default function LessonScreen() {
  const { course, lesson, tab, part } = useLocalSearchParams<{ course: string; lesson: string; tab?: string; part?: string }>()
  useLearningRefresh()
  const query = useQuery({ queryKey: ['lesson', course, lesson],
    queryFn: () => api<Lesson>(`/learning/concepts/${encodeURIComponent(lesson)}/?course=${encodeURIComponent(course)}`), enabled: !!course && !!lesson })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  const outline = useQuery({ queryKey: ['curriculum', course], queryFn: () => curriculum(course), enabled: !!course })
  return <Screen>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <Status pending={saved.isPending} error={saved.error} retry={() => void saved.refetch()} />}
    {query.data && <LessonContent key={`${query.data.slug}-${query.data.version}`} item={query.data}
      current={saved.data?.find(item => item.slug === query.data.slug)} course={course} ready={!!saved.data && !saved.isError}
      outline={outline.data} initialTab={tab} initialPart={part} />}
  </Screen>
}
