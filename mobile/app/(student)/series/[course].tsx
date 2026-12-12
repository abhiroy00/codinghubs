import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { errorMessage, publicAssetUrl } from '../../../src/api'
import { catalog, reportVideo, videoSeries, type Series, type SeriesVideo } from '../../../src/learning'
import { Icon } from '../../../src/icons'
import { clock } from '../../../src/video-player'
import { YouTubePlayer } from '../../../src/YouTubePlayer'
import { selectedVideo, selectionAfterReport } from '../../../src/course-navigation'
import { WorkspaceTabs } from '../../../src/WorkspaceTabs'
import { VideoWorkspace } from '../../../src/VideoWorkspace'
import type { YouTubePlayerHandle } from '../../../src/YouTubePlayer'
import { useLearningRefresh } from '../../../src/use-learning-refresh'
import { Button, colors, fonts, ProgressBar, Screen, Status, styles } from '../../../src/ui'

const tabs = [
  { value: 'playlist' as const, label: 'Lessons' }, { value: 'notes' as const, label: 'Notes' },
  { value: 'bookmarks' as const, label: 'Bookmarks' }, { value: 'resources' as const, label: 'Resources' },
  { value: 'about' as const, label: 'About' },
]
type SeriesTab = typeof tabs[number]['value']

function SeriesPlayer({ course, series, episode, startAt }: { course: string; series: Series; episode?: number; startAt?: number }) {
  const queries = useQueryClient()
  const router = useRouter()
  const [selected, setSelected] = useState(() => selectedVideo(series, episode)?.id)
  const [tab, setTab] = useState<SeriesTab>('playlist')
  const [currentTime, setCurrentTime] = useState(startAt ?? 0)
  const player = useRef<YouTubePlayerHandle | null>(null)
  const reports = useRef<Promise<void>>(Promise.resolve())
  const [notice, setNotice] = useState('')
  const details = useQuery({ queryKey: ['catalog'], queryFn: catalog })
  const current = selectedVideo(series, selected)
  const publicPlayback = series.public_playback === true
  const { completed, total } = series.progress
  const currentIndex = current ? series.videos.findIndex(video => video.id === current.id) : -1
  const previous = series.videos[currentIndex - 1]
  const next = series.videos[currentIndex + 1]
  const sources = details.data?.find(item => item.slug === course)?.sources ?? []

  const seekTo = (seconds: number) => { setCurrentTime(seconds); player.current?.seekTo(seconds) }
  useEffect(() => { setCurrentTime(current?.id === episode && startAt ? startAt : current?.last_position ?? current?.watched_seconds ?? 0) }, [current?.id, episode, startAt])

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
    {current?.youtube_id && <YouTubePlayer ref={player} key={current.id} id={current.youtube_id} title={current.title} watched={current.watched_seconds} lastPosition={current.last_position}
      startAt={current.id === episode ? startAt : undefined}
      completed={current.completed} tracked={!publicPlayback} onTimeUpdate={position => setCurrentTime(value => Math.floor(value) === Math.floor(position) ? value : position)}
      onReport={publicPlayback ? undefined : (position, ended) => report(current, position, ended)}
      onSkip={() => setNotice('Finish this part before skipping ahead.')} />}
    {current && <>
      <Text style={styles.heading} accessibilityRole="header">{current.number}. {current.title}</Text>
      <Text style={styles.muted}>{publicPlayback ? clock(current.duration_seconds) : current.completed ? 'Completed' : `${clock(current.watched_seconds)} / ${clock(current.duration_seconds)}`}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button compact secondary disabled={!previous?.unlocked} label="Previous lesson" onPress={() => previous?.unlocked && setSelected(previous.id)} />
        <Button compact disabled={!next?.unlocked} label="Next lesson" onPress={() => next?.unlocked && setSelected(next.id)} />
      </View>
    </>}
    {publicPlayback ? <Text style={styles.muted}>Public videos · Progress is not saved in demo mode.</Text> : <View style={{ gap: 8 }}><Text style={styles.muted}>{completed}/{total} videos complete</Text>
      <ProgressBar completed={completed} total={total} label={`${completed} of ${total} videos complete`} /></View>}
    {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
    {series.certificate && <View style={styles.card}>
      <Text style={styles.heading}>Course complete</Text><Button label="View certificate" onPress={() => router.push('/certificates')} />
    </View>}
    <WorkspaceTabs items={publicPlayback ? tabs.filter(item => item.value !== 'notes' && item.value !== 'bookmarks') : tabs} value={tab} onChange={setTab} />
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
          <Text style={[styles.text, { fontFamily: fonts.sansSemiBold }, !video.unlocked && { color: colors.muted }]}>{video.number}. {video.title}</Text>
          <Text style={styles.muted}>{clock(video.duration_seconds)} · {video.completed ? 'Completed' : video.unlocked ? 'Ready' : 'Locked'}</Text>
        </View>
      </Pressable>)}
    </>}
    {(tab === 'notes' || tab === 'bookmarks' || tab === 'resources') && current && <VideoWorkspace key={`${current.id}:${tab}`}
      tab={tab} courseSlug={course} video={current} currentTime={currentTime} onSeek={seekTo}
      publicPlayback={publicPlayback} publicResources={sources} />}
    {tab === 'about' && <View style={styles.card}>
      <Text style={styles.text}>{series.course.summary}</Text>
      {!!current?.summary && <Text style={styles.muted}>{current.summary}</Text>}
      {!publicPlayback && total > 0 && !series.certificate && <Text style={styles.muted}>Complete every video to earn your course certificate.</Text>}
    </View>}
    <Button label="Course path & practice" secondary onPress={() => router.push({ pathname: '/course/[course]', params: { course } })} />
  </>
}

export default function VideoSeriesScreen() {
  const { course, episode: episodeParam, t: timeParam } = useLocalSearchParams<{ course: string; episode?: string; t?: string }>()
  const episode = Number(episodeParam) || undefined
  const startAt = Number(timeParam) || undefined
  useLearningRefresh()
  const query = useQuery({ queryKey: ['series', course], queryFn: () => videoSeries(course), enabled: !!course })
  return <Screen>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <SeriesPlayer key={`${course}:${episode ?? ''}:${startAt ?? ''}`} course={course} series={query.data} episode={episode} startAt={startAt} />}
  </Screen>
}
