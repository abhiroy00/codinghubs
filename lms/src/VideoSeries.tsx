import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'
import { PortalIcon } from './portal-visuals'
import { VideoWorkspacePanel } from './VideoWorkspace'

export interface Video {
  id: number
  number: number
  title: string
  summary: string
  module: { id: number; slug:string; number: number; title: string } | null
  thumbnail_url?: string | null
  duration_seconds: number
  watched_seconds: number
  last_position: number
  completed: boolean
  unlocked: boolean
  youtube_id: string | null
}

export interface Series {
  course: { slug: string; title: string; summary: string; cover_url?: string | null; cover_small_url?: string | null }
  videos: Video[]
  progress: { completed: number; total: number }
  certificate: { code: string; status: 'valid' | 'revoked' | 'replaced' } | null
}

interface YouTubePlayer {
  getCurrentTime(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
  setPlaybackRate(rate: number): void
  destroy(): void
}

export interface PlayerHandle { seekTo(seconds: number): void }

interface YouTubeApi {
  Player: new (element: HTMLElement, options: {
    host: string
    videoId: string
    width: string
    height: string
    playerVars: Record<string, number | string>
    events: {
      onReady: (event: { target: YouTubePlayer }) => void
      onStateChange: (event: { data: number }) => void
      onError: () => void
    }
  }) => YouTubePlayer
}

declare global {
  interface Window { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void }
}

const PLAYING = 1, PAUSED = 2, ENDED = 0
// Heartbeats are checked against wall time on the server; this matches its 30-second window.
const REPORT_EVERY = 5_000
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
// Seeking up to this far past the furthest watched point is treated as normal buffering jitter.
const SEEK_TOLERANCE = 3

let youtubeApi: Promise<YouTubeApi> | undefined

function loadYouTube() {
  youtubeApi ??= new Promise<YouTubeApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT!) }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      script.remove()
      window.onYouTubeIframeAPIReady = previous
      youtubeApi = undefined
      reject(new Error('Could not load the YouTube player.'))
    }
    document.head.append(script)
  })
  return youtubeApi
}

export function clock(seconds: number) {
  const s = Math.floor(seconds)
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  return (parts[0] ? parts : parts.slice(1)).map((n, i) => i ? String(n).padStart(2, '0') : String(n)).join(':')
}

export const Player = forwardRef<PlayerHandle, { video: Video; autoPlay?: boolean; startAt?: number; onReport: (position: number, ended: boolean) => Promise<void>; onTimeUpdate?: (position: number) => void }>(function Player({ video, onReport, autoPlay = false, startAt = 0, onTimeUpdate }, forwardedRef) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YouTubePlayer | null>(null)
  const furthest = useRef(video.watched_seconds)
  const report = useRef(onReport)
  const updateTime = useRef(onTimeUpdate)
  // Read through a ref so finishing the video mid-playback does not recreate the player.
  const completed = useRef(video.completed)
  const [notice, setNotice] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [ready, setReady] = useState(false)
  const [rate, setRate] = useState(1)
  const [rates] = useState<number[]>([...PLAYBACK_RATES])
  report.current = onReport
  updateTime.current = onTimeUpdate
  completed.current = video.completed

  useImperativeHandle(forwardedRef, () => ({ seekTo: seconds => playerRef.current?.seekTo(seconds, true) }), [])

  useEffect(() => {
    let player: YouTubePlayer | undefined
    let watch: number | undefined
    let heartbeat: number | undefined
    let cancelled = false
    const stop = () => { window.clearInterval(watch); window.clearInterval(heartbeat) }
    const position = () => player?.getCurrentTime() ?? 0
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden' && player) void report.current(position(), false)
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    // Checked every second and on every state change, so a seek is caught even while buffering or paused.
    const guard = () => {
      const now = position()
      updateTime.current?.(now)
      if (!completed.current && now > furthest.current + SEEK_TOLERANCE) {
        player?.seekTo(furthest.current, true)
        setNotice('Finish watching this part before skipping ahead.')
        return true
      }
      furthest.current = Math.max(furthest.current, now)
      return false
    }

    void loadYouTube().then(YT => {
      if (cancelled || !host.current) return
      player = new YT.Player(host.current, {
        host: 'https://www.youtube-nocookie.com',
        videoId: video.youtube_id!,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: Number(autoPlay), controls: 1, fs: 1, disablekb: 0, rel: 0, playsinline: 1, modestbranding: 1, origin: window.location.origin },
        events: {
          onReady: ({ target }) => {
            playerRef.current = target
            setReady(true)
            target.setPlaybackRate?.(rate)
            if (startAt > 0) target.seekTo(Math.min(startAt, video.duration_seconds), true)
            else if (!completed.current && video.last_position > 0) target.seekTo(video.last_position, true)
            updateTime.current?.(startAt > 0 ? startAt : video.last_position)
          },
          onError: () => { stop(); setUnavailable(true) },
          onStateChange: ({ data }) => {
            stop()
            if (guard()) return
            if (data === PLAYING) {
              // Seed the server timestamp at playback start. Otherwise the first
              // five-second heartbeat has no trusted elapsed interval to count.
              void report.current(position(), false)
              watch = window.setInterval(guard, 1000)
              heartbeat = window.setInterval(() => void report.current(position(), false), REPORT_EVERY)
            } else if (data === PAUSED) void report.current(position(), false)
            else if (data === ENDED) void report.current(video.duration_seconds, true)
          },
        },
      })
    }).catch(() => { if (!cancelled) setUnavailable(true) })
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', saveWhenHidden)
      if (player) void report.current(position(), false)
      player?.destroy()
      playerRef.current = null
    }
  // Progress heartbeats refresh `video.last_position` from the API. Keep that
  // refreshed value out of the player lifecycle: this instance should resume
  // only from the position captured when this lesson was selected.
  }, [video.youtube_id, video.duration_seconds, autoPlay, startAt])

  return <div className="lp-video">
    <div className="lp-video-frame" ref={frame}>
      <div ref={host} title={video.title} />
      {!ready && !unavailable && <p className="lp-video-loading" role="status">Loading video...</p>}
    </div>
    {ready && <div className="lp-video-toolbar"><label>Playback speed<select aria-label="Playback speed" value={rate} onChange={event => {
      const value = Number(event.target.value)
      setRate(value)
      playerRef.current?.setPlaybackRate(value)
    }}>{rates.map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
      <button type="button" onClick={() => { const element = frame.current; if (!element) return; if (document.fullscreenElement) void document.exitFullscreen(); else void element.requestFullscreen?.() }}>Fullscreen</button>
    </div>}
    {unavailable ? <p role="status" className="lp-muted">The embedded player is unavailable.{' '}
      <a href={`https://www.youtube.com/watch?v=${video.youtube_id}`} target="_blank" rel="noreferrer">Watch on YouTube</a>.
      Progress is saved while watching inside the LMS.</p>
      : notice && <p role="status" className="lp-muted">{notice}</p>}
  </div>
})

export function useSeriesPlayback(initial: Series, episode = 0) {
  const [series, setSeries] = useState(initial)
  const [selected, setSelected] = useState(() =>
    (initial.videos.find(v => v.id === episode && v.unlocked) ?? initial.videos.find(v => v.unlocked && !v.completed) ?? initial.videos[0])?.id)
  const [error, setError] = useState('')
  const current = series.videos.find(v => v.id === selected)

  async function report(video: Video, position: number, ended: boolean) {
    try {
      const { data } = await api.post<Series>(`/learning/videos/${video.id}/progress/`, { position })
      setSeries(data)
      setError('')
      const next = data.videos.find(v => v.number === video.number + 1)
      if (ended && next?.unlocked) setSelected(selectedId => selectedId === video.id ? next.id : selectedId)
    } catch {
      setError('Your progress could not be saved. Check your connection; playback can continue.')
    }
  }

  return { series, current, select: setSelected, error, report }
}

function SeriesPlayer({ initial, episode, startAt = 0 }: { initial: Series; episode: number; startAt?: number }) {
  const { series, current, select, error, report } = useSeriesPlayback(initial, episode)
  const player = useRef<PlayerHandle | null>(null)
  const [currentTime, setCurrentTime] = useState(startAt)
  const { completed, total } = series.progress
  const currentIndex = current ? series.videos.findIndex(video => video.id === current.id) : -1
  const previous = series.videos[currentIndex - 1]
  const next = series.videos[currentIndex + 1]
  const seekTo = (seconds: number) => player.current?.seekTo(seconds)

  return <div className="lp-page lp-watch-page">
    <div className="lp-heading lp-video-course-heading">
      <div><p className="lp-eyebrow">VIDEO SERIES</p><h1>{series.course.title}</h1><p className="lp-muted">{completed} of {total} videos complete</p></div>
      <Link to="/lms/my-learning" className="lp-button lp-secondary">My courses</Link>
    </div>
    {error && <p role="alert">{error}</p>}
    {total === 0 ? <section className="lp-panel"><h2>Videos are being prepared</h2><p>Check back soon.</p></section> :
      <div className="lp-video-workspace">
        <section className="lp-video-main" aria-label="Current lesson">
          {current?.youtube_id ? <>
            <Player ref={player} key={current.id} video={current} autoPlay startAt={current.id === episode ? startAt : 0}
              onTimeUpdate={setCurrentTime} onReport={(position, ended) => report(current, position, ended)} />
            <div className="lp-current-lesson">
              <p className="lp-eyebrow">{current.module ? 'MODULE ' + current.module.number + ' · ' + current.module.title : 'VIDEO LESSON'} · EPISODE {current.number}</p>
              <h2>{current.title}</h2>
              <Link className="lp-text-button" to={'/lms/discussions?tab=questions&create=question&course=' + encodeURIComponent(series.course.slug) + (current.module ? '&module=' + encodeURIComponent(current.module.slug) : '')}>Ask a doubt about this lesson</Link>
              <Link className="lp-text-button" to={'/lms/discussions?tab=questions&course=' + encodeURIComponent(series.course.slug) + (current.module ? '&module=' + encodeURIComponent(current.module.slug) : '')}>View course questions</Link>
            </div>
            <label htmlFor="video-progress" className="lp-muted">
              {current.completed ? 'Completed' : `Watched ${clock(current.watched_seconds)} of ${clock(current.duration_seconds)}`}
            </label>
            <progress id="video-progress" max={current.duration_seconds} value={current.watched_seconds} />
            {current.summary && <p>{current.summary}</p>}
            <nav className="lp-player-nav" aria-label="Lesson navigation">
              <button className="lp-button lp-secondary" type="button" disabled={!previous?.unlocked} onClick={() => previous && select(previous.id)}>
                <PortalIcon name="chevron" /> Previous lesson
              </button>
              <button className="lp-button" type="button" disabled={!next?.unlocked} onClick={() => next && select(next.id)}>
                Next lesson <PortalIcon name="arrow" />
              </button>
            </nav>
          </> : <p className="lp-panel">Finish the previous video to unlock this one.</p>}
        <details className="lp-playlist">
          <summary>Course contents · {total} videos</summary>
          <ol>{series.videos.map(video => <li key={video.id}>
            <button type="button" disabled={!video.unlocked} aria-current={video.id === current?.id ? 'true' : undefined}
              onClick={() => select(video.id)}>
              {video.thumbnail_url && <img className="lp-video-thumbnail" src={video.thumbnail_url} alt="" loading="lazy" />}
              <PortalIcon name={video.completed ? 'check' : video.unlocked ? 'play' : 'lock'} />
              <span><strong>{video.number}. {video.title}</strong>
                <small>{clock(video.duration_seconds)} {'·'} {video.completed ? 'Completed' : video.unlocked ? 'Unlocked' : 'Locked'}</small></span>
            </button>
          </li>)}</ol>
          {series.certificate && <div className="lp-certificate-note" role="status">
            <strong>Series complete</strong>
            <Link className="lp-text-button" to="/lms/certificates">View certificate <PortalIcon name="arrow" /></Link>
            <small>Certificate {series.certificate.code}</small>
          </div>}
        </details>
        </section>
        {current && <VideoWorkspacePanel courseSlug={series.course.slug} video={current} currentTime={currentTime} onSeek={seekTo} />}
      </div>}
  </div>
}

export function VideoSeries() {
  const { course = '' } = useParams()
  const [params] = useSearchParams()
  const episode = Number(params.get('episode'))
  const startAt = Math.max(0, Number(params.get('t')) || 0)
  const series = usePortalData<Series>('/learning/courses/' + encodeURIComponent(course) + '/videos/')
  if (series.data) return <SeriesPlayer key={course + ':' + episode + ':' + startAt} initial={series.data} episode={episode} startAt={startAt} />
  return <div className="lp-page"><h1>Video series</h1><RequestStatus {...series} />
    {series.error && <Link to="/lms/catalog">Back to the catalog</Link>}
  </div>
}
