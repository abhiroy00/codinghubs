import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { errorMessage, publicAssetUrl } from '../../../src/api'
import { catalog, reportVideo, videoSeries, type Series, type SeriesVideo } from '../../../src/learning'
import { Icon } from '../../../src/icons'
import { clock } from '../../../src/video-player'
import { YouTubePlayer } from '../../../src/YouTubePlayer'
import { ResourceLink } from '../../../src/LessonPartContent'
import { selectedVideo, selectionAfterReport } from '../../../src/course-navigation'
import { WorkspaceTabs } from '../../../src/WorkspaceTabs'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, colors, ProgressBar, Screen, Status, styles } from '../../../src/ui'

const tabs = [{ value: 'playlist' as const, label: 'Lessons' }, { value: 'resources' as const, label: 'Resources' }, { value: 'about' as const, label: 'About' }]

function SeriesPlayer({ course, series }: { course: string; series: Series }) {
  const queries = useQueryClient()
  const router = useRouter()
  const [selected, setSelected] = useState(() => selectedVideo(series)?.id)
  const [tab, setTab] = useState<'playlist' | 'resources' | 'about'>('playlist')
  const reports = useRef<Promise<void>>(Promise.resolve())
  const [notice, setNotice] = useState('')
  const details = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const current = selectedVideo(series, selected)
  const publicPlayback = series.public_playback === true
  const { completed, total } = series.progress
  const sources = details.data?.find(item => item.slug === course)?.sources ?? []

  function report(video: SeriesVideo, position: number, ended: boolean) {
    if (publicPlayback) return
    reports.current = reports.current.then(async () => {
      try {
        const data = await reportVideo(video.id, ended ? video.duration_seconds : position)
        queries.setQueryData(['series', course], data)
        void queries.invalidateQueries({ queryKey: ['enrollments'] }); void queries.invalidateQueries({ queryKey: ['dashboard'] })
        setNotice(''); setSelected(value => selectionAfterReport(data, value ?? current?.id, video.id, ended))
        if (data.certificate) void queries.invalidateQueries({ queryKey: ['certificates'] })
      } catch (failure) { setNotice(`Progress was not saved. ${errorMessage(failure)}`) }
    })
  }

  return <>
    <Text style={[styles.title, { fontSize: 25, lineHeight: 32 }]} accessibilityRole="header">{series.course.title}</Text>
    {current?.youtube_id && <YouTubePlayer key={current.id} id={current.youtube_id} title={current.title} watched={current.watched_seconds} lastPosition={current.last_position}
      completed={current.completed} tracked={!publicPlayback} onReport={publicPlayback ? undefined : (position, ended) => report(current, position, ended)}
      onSkip={() => setNotice('Finish this part before skipping ahead.')} />}
    {current && <>
      <Text style={styles.heading} accessibilityRole="header">{current.number}. {current.title}</Text>
      <Text style={styles.muted}>{publicPlayback ? clock(current.duration_seconds) : current.completed ? 'Completed' : `${clock(current.watched_seconds)} / ${clock(current.duration_seconds)}`}</Text>
    </>}
    {publicPlayback ? <Text style={styles.muted}>Public videos · Progress is not saved in demo mode.</Text> : <View style={{ gap: 8 }}><Text style={styles.muted}>{completed}/{total} videos complete</Text>
      <ProgressBar completed={completed} total={total} label={`${completed} of ${total} videos complete`} /></View>}
    {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
    {series.certificate && <View style={styles.card}>
      <Text style={styles.heading}>Course complete</Text><Button label="View certificate" onPress={() => router.push('/certificates')} />
    </View>}
    <WorkspaceTabs items={tabs} value={tab} onChange={setTab} />
    {tab === 'playlist' && <>
      {total === 0 && <View style={styles.card}><Text style={styles.muted}>Videos are in preparation.</Text></View>}
      {series.videos.map(video => <Pressable key={video.id} accessibilityRole="button"
        accessibilityLabel={`${video.number}. ${video.title}. ${video.completed ? 'Completed' : video.unlocked ? 'Open video' : 'Finish previous video to unlock'}`}
        accessibilityState={{ disabled: !video.unlocked, selected: video.id === current?.id }} disabled={!video.unlocked} onPress={() => setSelected(video.id)}
        style={{ flexDirection: 'row', gap: 12, padding: 16, minHeight: 72, borderRadius: 12, borderWidth: 1,
          borderColor: video.id === current?.id ? colors.blue : colors.line, backgroundColor: video.id === current?.id ? colors.blueTint : colors.surface }}>
        {video.thumbnail_url
          ? <Image source={{ uri: publicAssetUrl(video.thumbnail_url)! }} style={{ width: 96, height: 60, borderRadius: 8, backgroundColor: colors.line }} resizeMode="cover" accessibilityLabel={`${video.title} thumbnail`} />
          : <Icon name={video.completed ? 'check_circle' : video.unlocked ? 'play_circle' : 'lock'} size={25} color={video.unlocked ? colors.blue : colors.muted} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.text, { fontWeight: '600' }, !video.unlocked && { color: colors.muted }]}>{video.number}. {video.title}</Text>
          <Text style={styles.muted}>{clock(video.duration_seconds)} · {video.completed ? 'Completed' : video.unlocked ? 'Ready' : 'Locked'}</Text>
        </View>
      </Pressable>)}
    </>}
    {tab === 'resources' && <>
      <Status pending={details.isPending} error={details.error} retry={() => void details.refetch()} />
      {sources.map(source => <ResourceLink key={source.url} {...source} />)}
      {details.data && !sources.length && <Text style={styles.muted}>No extra resources for this course yet.</Text>}
      <Button label="Saved downloads" secondary onPress={() => router.push('/downloads')} />
    </>}
    {tab === 'about' && <View style={styles.card}>
      <Text style={styles.text}>{series.course.summary}</Text>
      {!!current?.summary && <Text style={styles.muted}>{current.summary}</Text>}
      {!publicPlayback && total > 0 && !series.certificate && <Text style={styles.muted}>Complete every video to earn your course certificate.</Text>}
    </View>}
    <Button label="Course path & practice" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course } })} />
  </>
}

export default function VideoSeriesScreen() {
  const { course } = useLocalSearchParams<{ course: string }>()
  useLearningRefresh()
  const query = useQuery({ queryKey: ['series', course], queryFn: () => videoSeries(course), enabled: !!course })
  return <Screen>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <SeriesPlayer key={course} course={course} series={query.data} />}
  </Screen>
}
