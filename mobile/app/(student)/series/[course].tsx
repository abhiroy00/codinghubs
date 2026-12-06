import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { errorMessage } from '../../../src/api'
import { reportVideo, videoSeries, type Series, type SeriesVideo } from '../../../src/learning'
import { clock, ORIGIN, playerPage } from '../../../src/video-player'
import { Button, colors, ProgressBar, Screen, Status, styles } from '../../../src/ui'

function Player({ video, onReport, onSkip }: {
  video: SeriesVideo; onReport: (position: number, ended: boolean) => void; onSkip: () => void
}) {
  // Built once per video: a new html source would reload the player after every saved report.
  const [source] = useState(() => ({ html: playerPage(video), baseUrl: ORIGIN }))
  if (!video.youtube_id || !/^[A-Za-z0-9_-]{11}$/.test(video.youtube_id)) return null
  function receive(event: WebViewMessageEvent) {
    let message: { type?: string; position?: unknown }
    try { message = JSON.parse(event.nativeEvent.data) } catch { return }
    if (message.type === 'report' && typeof message.position === 'number') onReport(message.position, false)
    else if (message.type === 'ended') onReport(video.duration_seconds, true)
    else if (message.type === 'skip') onSkip()
  }
  return <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
    <WebView source={source} onMessage={receive} allowsInlineMediaPlayback
      allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} accessibilityLabel={`Video player: ${video.title}`}
      onShouldStartLoadWithRequest={request => {
        // Keep the player page in place; links such as the YouTube logo open in the browser.
        if (request.isTopFrame === false || request.url.startsWith(ORIGIN) || request.url === 'about:blank') return true
        void Linking.openURL(request.url)
        return false
      }} />
  </View>
}

function SeriesPlayer({ course, series }: { course: string; series: Series }) {
  const queries = useQueryClient()
  const router = useRouter()
  const [selected, setSelected] = useState(() => (series.videos.find(v => v.unlocked && !v.completed) ?? series.videos[0])?.id)
  const [notice, setNotice] = useState('')
  const current = series.videos.find(v => v.id === selected)
  const { completed, total } = series.progress

  async function report(video: SeriesVideo, position: number, ended: boolean) {
    try {
      const data = await reportVideo(video.id, position)
      queries.setQueryData(['series', course], data)
      void queries.invalidateQueries({ queryKey: ['enrollments'] })
      setNotice('')
      const next = data.videos.find(v => v.number === video.number + 1)
      if (ended && next?.unlocked) setSelected(next.id)
      if (data.certificate && !series.certificate) void queries.invalidateQueries({ queryKey: ['certificates'] })
    } catch (failure) {
      setNotice(`Progress was not saved. ${errorMessage(failure)}`)
    }
  }

  return <>
    <Text style={styles.muted}>Video series</Text>
    <Text style={styles.title} accessibilityRole="header">{series.course.title}</Text>
    <View style={styles.card}>
      <Text style={styles.text}>{completed} of {total} videos complete</Text>
      <ProgressBar completed={completed} total={total} label={`${completed} of ${total} videos complete`} />
      {series.certificate ? <View style={[styles.field, { borderLeftWidth: 4, borderLeftColor: colors.accent, paddingLeft: 12 }]}>
        <Text style={styles.heading}>Series complete. Your certificate has been issued.</Text>
        <Text selectable style={styles.muted}>Certificate ID {series.certificate.code}</Text>
        <Button label="View certificate" onPress={() => router.push('/certificates')} />
      </View> : total > 0 && <Text style={styles.muted}>Watch every video to receive your certificate.</Text>}
    </View>
    {notice ? <Text accessibilityRole="alert" style={styles.error}>{notice}</Text> : null}
    {total === 0 ? <View style={styles.card}><Text style={styles.text}>Videos are being prepared. Check back soon.</Text></View> : <>
      {current?.youtube_id ? <>
        <Player key={current.id} video={current} onReport={(position, ended) => void report(current, position, ended)}
          onSkip={() => setNotice('Finish watching this part before skipping ahead.')} />
        <Text style={styles.heading} accessibilityRole="header">{current.number}. {current.title}</Text>
        <Text style={styles.muted}>
          {current.completed ? 'Completed' : `Watched ${clock(current.watched_seconds)} of ${clock(current.duration_seconds)}`}
        </Text>
        <ProgressBar completed={current.watched_seconds} total={current.duration_seconds}
          label={`Watched ${clock(current.watched_seconds)} of ${clock(current.duration_seconds)}`} />
        {current.summary ? <Text style={styles.text}>{current.summary}</Text> : null}
      </> : <View style={styles.card}><Text style={styles.text}>Finish the previous video to unlock this one.</Text></View>}
      <View style={styles.card}>
        <Text style={styles.heading} accessibilityRole="header">Playlist</Text>
        {series.videos.map(video => <Pressable key={video.id} accessibilityRole="button"
          accessibilityState={{ disabled: !video.unlocked, selected: video.id === selected }} disabled={!video.unlocked}
          onPress={() => setSelected(video.id)}
          style={{ flexDirection: 'row', gap: 12, padding: 10, minHeight: 48, borderRadius: 8,
            backgroundColor: video.id === selected ? colors.canvas : undefined,
            borderLeftWidth: 3, borderLeftColor: video.id === selected ? colors.accent : 'transparent' }}>
          <Text style={[styles.text, { width: 24 }]} importantForAccessibility="no">{video.completed ? '✓' : video.unlocked ? '▶' : '🔒'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { fontWeight: '700' }, !video.unlocked && { color: colors.muted }]}>{video.number}. {video.title}</Text>
            <Text style={styles.muted}>{clock(video.duration_seconds)} · {video.completed ? 'Completed' : video.unlocked ? 'Unlocked' : 'Locked'}</Text>
          </View>
        </Pressable>)}
      </View>
    </>}
  </>
}

export default function VideoSeriesScreen() {
  const { course } = useLocalSearchParams<{ course: string }>()
  const query = useQuery({ queryKey: ['series', course], queryFn: () => videoSeries(course), enabled: !!course })
  return <Screen>
    <Status pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <SeriesPlayer key={course} course={course} series={query.data} />}
  </Screen>
}
