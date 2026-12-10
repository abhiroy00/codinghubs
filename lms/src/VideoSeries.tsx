import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'
import { PortalIcon } from './portal-visuals'

export interface Video {
  id: number
  number: number
  title: string
  summary: string
  duration_seconds: number
  watched_seconds: number
  last_position: number
  completed: boolean
  unlocked: boolean
  youtube_id: string | null
}

export interface Series {
  course: { slug: string; title: string; summary: string }
  videos: Video[]
  progress: { completed: number; total: number }
  certificate: { code: string; status: 'valid' | 'revoked' | 'replaced' } | null
}

interface YouTubePlayer {
  getCurrentTime(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
  destroy(): void
}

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
const REPORT_EVERY = 10_000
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

export function Player({ video, onReport, autoPlay = false }: { video: Video; autoPlay?: boolean; onReport: (position: number, ended: boolean) => Promise<void> }) {
  const host = useRef<HTMLDivElement>(null)
  const furthest = useRef(video.watched_seconds)
  const report = useRef(onReport)
  // Read through a ref so finishing the video mid-playback does not recreate the player.
  const completed = useRef(video.completed)
  const [notice, setNotice] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [ready, setReady] = useState(false)
  report.current = onReport
  completed.current = video.completed

  useEffect(() => {
    let player: YouTubePlayer | undefined
    let watch: number | undefined
    let heartbeat: number | undefined
    let cancelled = false
    const stop = () => { window.clearInterval(watch); window.clearInterval(heartbeat) }
    const position = () => player?.getCurrentTime() ?? 0
    // Checked every second and on every state change, so a seek is caught even while buffering or paused.
    const guard = () => {
      const now = position()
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
            setReady(true)
            if (!completed.current && video.last_position > 0) target.seekTo(video.last_position, true)
          },
          onError: () => { stop(); setUnavailable(true) },
          onStateChange: ({ data }) => {
            stop()
            if (guard()) return
            if (data === PLAYING) {
              watch = window.setInterval(guard, 1000)
              heartbeat = window.setInterval(() => void report.current(position(), false), REPORT_EVERY)
            } else if (data === PAUSED) void report.current(position(), false)
            else if (data === ENDED) void report.current(video.duration_seconds, true)
          },
        },
      })
    }).catch(() => { if (!cancelled) setUnavailable(true) })
    return () => { cancelled = true; stop(); player?.destroy() }
  }, [video.youtube_id, video.duration_seconds, autoPlay])

  return <div className="lp-video">
    <div className="lp-video-frame">
      <div ref={host} title={video.title} />
      {!ready && !unavailable && <p className="lp-video-loading" role="status">Loading video...</p>}
    </div>
    {unavailable ? <p role="status" className="lp-muted">The embedded player is unavailable.{' '}
      <a href={`https://www.youtube.com/watch?v=${video.youtube_id}`} target="_blank" rel="noreferrer">Watch on YouTube</a>.
      Progress is saved while watching inside the LMS.</p>
      : notice && <p role="status" className="lp-muted">{notice}</p>}
  </div>
}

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

function SeriesPlayer({ initial, episode }: { initial: Series; episode: number }) {
  const { series, current, select, error, report } = useSeriesPlayback(initial, episode)
  const { completed, total } = series.progress
  const currentIndex = current ? series.videos.findIndex(video => video.id === current.id) : -1
  const previous = series.videos[currentIndex - 1]
  const next = series.videos[currentIndex + 1]

  return <div className="lp-page lp-watch-page">
    <div className="lp-heading">
      <h1>{series.course.title}</h1>
      <Link to="/lms/my-learning" className="lp-button lp-secondary">My courses</Link>
    </div>
    {error && <p role="alert">{error}</p>}
    {total === 0 ? <section className="lp-panel"><h2>Videos are being prepared</h2><p>Check back soon.</p></section> :
      <div className="lp-series">
        <section className="lp-series-main" aria-label="Current lesson">
          {current?.youtube_id ? <>
            <Player key={current.id} video={current} autoPlay onReport={(position, ended) => report(current, position, ended)} />
            <h2>{current.number}. {current.title}</h2>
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
        </section>
        <nav className="lp-panel lp-playlist" aria-label="Videos in this series">
          <h2>Course playlist</h2>
          <label htmlFor="series-progress">{completed} of {total} lessons complete</label>
          <progress id="series-progress" max={total} value={completed} />
          <ol>{series.videos.map(video => <li key={video.id}>
            <button type="button" disabled={!video.unlocked} aria-current={video.id === current?.id ? 'true' : undefined}
              onClick={() => select(video.id)}>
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
        </nav>
      </div>}
  </div>
}

export function VideoSeries() {
  const { course = '' } = useParams()
  const [params] = useSearchParams()
  const episode = Number(params.get('episode'))
  const series = usePortalData<Series>(`/learning/courses/${encodeURIComponent(course)}/videos/`)
  if (series.data) return <SeriesPlayer key={`${course}:${episode}`} initial={series.data} episode={episode} />
  return <div className="lp-page"><h1>Video series</h1><RequestStatus {...series} />
    {series.error && <Link to="/lms/catalog">Back to the catalog</Link>}
  </div>
}
