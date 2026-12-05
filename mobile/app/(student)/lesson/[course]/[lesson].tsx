import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEvent } from 'expo'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { api, change, errorMessage } from '../../../../src/api'
import { LessonAssessment, updateProgress } from '../../../../src/LessonAssessment'
import { LessonMentor } from '../../../../src/LessonMentor'
import { partLabels, progress, type Block, type Lesson, type Part, type Progress } from '../../../../src/learning'
import { Button, ProgressBar, Screen, Status, styles } from '../../../../src/ui'

const parts = Object.keys(partLabels) as Part[]

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri)
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  if (status === 'error') return <Text style={styles.error}>Video is unavailable. Use the transcript below.</Text>
  return <VideoView style={{ width: '100%', aspectRatio: 16 / 9 }} player={player} nativeControls />
}

function LessonBlock({ block }: { block: Block }) {
  return <View style={styles.card}>
    {block.title ? <Text accessibilityRole="header" style={styles.heading}>{block.title}</Text> : null}
    {block.type === 'video' ? <>
      {/^https:\/\//i.test(block.body) && <Video uri={block.body} />}
      {block.transcript && <>
        <Text style={styles.heading}>Transcript</Text>
        <Text style={styles.text}>{block.transcript}</Text>
      </>}
    </> : <>
      <Text selectable style={[styles.text, block.type !== 'text' && { fontFamily: 'monospace' }]}>{block.body}</Text>
      {block.expected_output ? <Text selectable style={styles.muted}>{block.expected_output}</Text> : null}
    </>}
  </View>
}

function LessonContent({ item, current, course }: { item: Lesson; current: Progress | undefined; course: string }) {
  const [part, setPart] = useState<Part>('concept')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const queries = useQueryClient()
  const router = useRouter()
  const complete = current?.version === item.version ? current.parts : []

  async function mark() {
    setBusy(true)
    setError('')
    try {
      const payload = await change<Progress>(`/learning/concepts/${item.slug}/progress/`, 'PATCH', {
        version: item.version,
        parts: complete.includes(part) ? complete.filter(name => name !== part) : [...complete, part],
      })
      updateProgress(queries, payload)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Text accessibilityRole="header" style={styles.title}>{item.title}</Text>
    <Text style={styles.text}>{item.seo_description}</Text>
    <Button label="Course outline" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course } })} />
    <LessonMentor slug={item.slug} version={item.version} />
    <Text style={styles.muted}>{complete.length} of {parts.length} parts complete{current?.version === item.version && current.best_score > 0
      ? ` · Best quiz score ${current.best_score}%` : ''}</Text>
    <ProgressBar completed={complete.length} total={parts.length} />
    <View style={styles.row}>{parts.map(name => <Button key={name} label={partLabels[name]}
      secondary={name !== part} disabled={busy} onPress={() => setPart(name)} />)}</View>
    {item.content[part].blocks.map((block, index) => <LessonBlock key={`${part}-${index}`} block={block} />)}
    {part === 'assessment' && <LessonAssessment lesson={item} />}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button label={busy ? 'Saving…' : complete.includes(part) ? 'Mark part incomplete' : 'Mark part complete'}
      disabled={busy} onPress={() => void mark()} />
    {item.references.some(resource => /^https:\/\//i.test(resource.url)) && <Text style={styles.heading}>Learning resources</Text>}
    {item.references.filter(resource => /^https:\/\//i.test(resource.url)).map(resource => <Button
      key={resource.url} label={resource.title} secondary
      onPress={() => void Linking.openURL(resource.url).catch(() => setError('The resource could not be opened.'))} />)}
  </>
}

export default function LessonScreen() {
  const { course, lesson } = useLocalSearchParams<{ course: string; lesson: string }>()
  const query = useQuery({
    queryKey: ['lesson', course, lesson],
    queryFn: () => api<Lesson>(`/learning/concepts/${encodeURIComponent(lesson)}/?course=${encodeURIComponent(course)}`),
    enabled: !!course && !!lesson,
  })
  const saved = useQuery({ queryKey: ['progress'], queryFn: progress })
  return <Screen>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <Status pending={saved.isPending} error={saved.error} retry={() => void saved.refetch()} />}
    {query.data && saved.data && <LessonContent key={`${query.data.slug}-${query.data.version}`} item={query.data}
      current={saved.data.find(item => item.slug === query.data.slug)} course={course} />}
  </Screen>
}
