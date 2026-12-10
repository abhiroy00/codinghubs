import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminApi } from '../api'
import { SITE_URL } from '../content/liveUrl'

interface Course {
  id: number
  slug: string
  title: string
  category: string
  summary: string
  is_active: boolean
  is_archived: boolean
  requires_enrollment: boolean
  commerce_course: string | null
  videos_total: number
  videos_published: number
  cover_youtube_id?: string | null
  cover_url?: string | null
  cover_small_url?: string | null
  runtime_seconds?: number
  lessons_total: number
  lessons_published: number
  publish_blockers: string[]
  modules?: ModuleOption[]
  can_publish?: boolean
  can_delete?: boolean
  can_restore?: boolean
}

interface Video {
  id: number
  position: number
  title: string
  summary: string
  youtube_id: string
  duration_seconds: number
  is_published: boolean
  learners: number
  module_id: number | null
  module_title: string | null
}

interface ModuleOption { id: number; number: number; title: string }

type Failure = { response?: { status?: number; data?: Record<string, unknown> } }

const ROOT = '/video-series'
const YOUTUBE_ID = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([A-Za-z0-9_-]{11})|^([A-Za-z0-9_-]{11})$/

function problem(failure: unknown, fallback: string) {
  const data = (failure as Failure).response?.data
  if (!data) return fallback
  if (typeof data.detail === 'string') return data.detail
  const first = Object.entries(data)[0]
  if (!first) return fallback
  const [field, value] = first
  const text = Array.isArray(value) ? String(value[0]) : String(value)
  return field === 'non_field_errors' ? text : `${field.replace('_', ' ')}: ${text}`
}

function clock(seconds: number) {
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return (parts[0] ? parts : parts.slice(1)).map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join(':')
}

function previewId(value: string) {
  const match = value.trim().match(YOUTUBE_ID)
  return match ? match[1] ?? match[2] : ''
}

function Thumbnail({ id, title }: { id: string; title: string }) {
  return id ? <img className="vs-thumb" src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt={`Thumbnail: ${title || 'video'}`} width={160} height={90} loading="lazy" />
    : <span className="vs-thumb vs-thumb-empty" aria-hidden="true">No video</span>
}

function NewSeries({ onCreated }: { onCreated: (course: Course) => void }) {
  const [form, setForm] = useState({ title: '', category: '', summary: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onCreated((await adminApi.post<Course>('/learning/series/', form)).data)
      setForm({ title: '', category: '', summary: '' })
    } catch (failure) {
      setError(problem(failure, 'The series was not created. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return <form className="ad-org-form" onSubmit={submit}>
    <h2>New series</h2>
    <p className="ad-muted">Creates a free course. It goes live for students as soon as you add its first video.</p>
    <div className="ad-org-grid">
      <label>Title<input id="series-title" required maxLength={180} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
      <label>Category<input id="series-category" required maxLength={100} placeholder="Artificial intelligence" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></label>
    </div>
    <label>Summary<textarea id="series-summary" required rows={2} maxLength={2000} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} /></label>
    {error && <p className="ad-error" role="alert">{error}</p>}
    <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create series'}</button>
  </form>
}

export function VideoSeriesList() {
  const [rows, setRows] = useState<Course[]>()
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [notice, setNotice] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    adminApi.get<Course[]>(`/learning/series/${showArchived ? '?archived=1' : ''}`).then(r => { if (active) setRows(r.data) })
      .catch(failure => { if (active) setError(problem(failure, 'Courses could not be loaded.')) })
    return () => { active = false }
  }, [reload, showArchived])

  async function archive(course: Course) {
    const confirmed = window.confirm(`Remove “${course.title}” from the active list and hide it from students? Its lessons, videos, learner progress and certificates will be preserved. You can restore it from Archived.`)
    if (!confirmed) return
    setBusyId(course.id)
    setError('')
    try {
      await adminApi.delete(`/learning/series/${course.id}/archive/`)
      setRows(current => current?.filter(row => row.id !== course.id))
      setNotice(`${course.title} was removed from the active list. Its learning records are preserved under Archived.`)
    } catch (failure) {
      setError(problem(failure, 'The course could not be removed. Try again.'))
    } finally {
      setBusyId(null)
    }
  }

  async function restore(course: Course) {
    setBusyId(course.id)
    setError('')
    try {
      await adminApi.post(`/learning/series/${course.id}/restore/`, {})
      setRows(current => current?.filter(row => row.id !== course.id))
      setNotice(`${course.title} was restored offline. Publish it when it is ready for students.`)
    } catch (failure) {
      setError(problem(failure, 'The course could not be restored. Try again.'))
    } finally {
      setBusyId(null)
    }
  }

  return <>
    <h1 className="ad-h1">Video series</h1>
    <p className="ad-muted">Upload the video to YouTube (Unlisted is fine), open a course and paste the link. The title and length fill in automatically, and students see it in the portal and the mobile app.</p>
    <NewSeries onCreated={course => { setNotice(`${course.title} created. Add its videos below.`); setReload(n => n + 1) }} />
    <button type="button" className="ad-btn" aria-pressed={showArchived} onClick={() => { setShowArchived(value => !value); setRows(undefined); setNotice(''); setError('') }}>
      {showArchived ? 'Back to active series' : 'View archived series'}
    </button>
    <p className="ad-muted">{showArchived ? 'Archived courses are hidden from students. Restore one to make it available for publishing again.' : 'Remove an unused course with Delete. Learner history is preserved, and archived courses can be restored.'}</p>
    {notice && <p className="ad-notice ok" role="status">{notice}</p>}
    {error && <p className="ad-error" role="alert">{error}</p>}
    <div className="ad-tablewrap">
      <table className="ad-table">
        <thead><tr><th>Course</th><th>Status</th><th>Videos</th><th>Access</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows?.map(course => <tr key={course.id}>
            <td><div className="vs-series-cell">
              {course.cover_small_url || course.cover_url
                ? <img className="vs-thumb" src={course.cover_small_url || course.cover_url!} alt={`Course thumbnail: ${course.title}`} width={160} height={90} loading="lazy" />
                : <Thumbnail id={course.cover_youtube_id ?? ''} title={course.title} />}
              <span><Link to={`${ROOT}/${course.id}`}>{course.title}</Link><br /><small className="ad-muted">{course.category}</small></span>
            </div></td>
            <td><span className={`ad-badge ${course.is_active ? 'st-paid' : 'st-pending'}`}>{course.is_active ? 'Live' : 'Offline'}</span></td>
            <td>{course.videos_published} published{course.videos_total > course.videos_published && ` · ${course.videos_total - course.videos_published} draft`}
              {!!course.runtime_seconds && <><br /><small className="ad-muted">{clock(course.runtime_seconds)} total</small></>}</td>
            <td>{course.requires_enrollment ? `Paid${course.commerce_course ? ` · ${course.commerce_course}` : ' · not mapped'}` : 'Free'}</td>
            <td className="nowrap">
              <Link className="ad-btn" to={`${ROOT}/${course.id}`}>Manage videos</Link>{' '}
              {showArchived && course.can_restore && <button type="button" className="ad-btn" disabled={busyId === course.id} onClick={() => void restore(course)}>{busyId === course.id ? 'Restoring…' : 'Restore'}</button>}
              {!showArchived && course.can_delete && <button type="button" className="ad-btn ad-btn-danger" disabled={busyId === course.id} onClick={() => void archive(course)}>{busyId === course.id ? 'Removing…' : 'Delete'}</button>}
            </td>
          </tr>)}
          {rows && rows.length === 0 && <tr><td colSpan={5} className="ad-muted">{showArchived ? 'No archived courses.' : 'No courses yet. Create the first series above.'}</td></tr>}
        </tbody>
      </table>
    </div>
    {!rows && !error && <p role="status">Loading courses…</p>}
  </>
}

interface VideoForm { title: string; youtube: string; duration: string; summary: string; is_published: boolean; module_id: number | null }
const emptyVideo: VideoForm = { title: '', youtube: '', duration: '', summary: '', is_published: true, module_id: null }
type Update = (change: (form: VideoForm) => VideoForm) => void

interface ProbePlayer { getDuration(): number; getVideoData?: () => { title?: string }; destroy(): void }
interface YouTubeApi {
  Player: new (element: HTMLElement, options: {
    videoId: string; width: number; height: number; playerVars: Record<string, number>
    events: { onReady: (event: { target: ProbePlayer }) => void; onError: () => void }
  }) => ProbePlayer
}
declare global {
  interface Window { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void }
}

let youtubeApi: Promise<YouTubeApi> | undefined
function loadYouTube() {
  youtubeApi ??= new Promise(resolve => {
    if (window.YT?.Player) return resolve(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { previous?.(); resolve(window.YT!) }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
  return youtubeApi
}

type Details = { status: 'idle' | 'reading' | 'done' | 'failed'; title?: string; seconds?: number }

/** Reads a video's title and length from YouTube's own player, so staff only paste the link. No API key is needed. */
function useYouTubeDetails(id: string): Details {
  const [details, setDetails] = useState<Details & { id?: string }>({ status: 'idle' })
  useEffect(() => {
    if (!id) return
    let cancelled = false
    let poll: number | undefined
    let player: ProbePlayer | undefined
    const host = document.createElement('div')
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;left:-10000px;top:0;width:320px;height:180px;'
    box.setAttribute('aria-hidden', 'true')
    box.append(host)
    document.body.append(box)
    const finish = (result: Details) => { if (!cancelled) setDetails({ ...result, id }) }
    const giveUp = window.setTimeout(() => finish({ status: 'failed' }), 15000)
    void loadYouTube().then(YT => {
      if (cancelled) return
      player = new YT.Player(host, {
        videoId: id, width: 320, height: 180, playerVars: { autoplay: 0, controls: 0 },
        events: {
          onReady: ({ target }) => {
            let tries = 0
            // The length can read 0 for a moment after the player is ready.
            poll = window.setInterval(() => {
              const seconds = Math.round(target.getDuration())
              if (seconds > 0 || ++tries > 20) {
                window.clearInterval(poll)
                window.clearTimeout(giveUp)
                finish(seconds > 0 ? { status: 'done', seconds, title: target.getVideoData?.().title || undefined } : { status: 'failed' })
              }
            }, 200)
          },
          onError: () => { window.clearTimeout(giveUp); finish({ status: 'failed' }) },
        },
      })
    })
    return () => {
      cancelled = true
      window.clearInterval(poll)
      window.clearTimeout(giveUp)
      player?.destroy()
      box.remove()
    }
  }, [id])
  if (!id) return { status: 'idle' }
  return details.id === id ? details : { status: 'reading' }
}

function VideoFields({ form, update, modules }: { form: VideoForm; update: Update; modules: ModuleOption[] }) {
  const id = previewId(form.youtube)
  const details = useYouTubeDetails(id)
  useEffect(() => {
    if (details.status !== 'done') return
    // Fill only what staff have not typed themselves, and only for the link still in the field.
    update(current => previewId(current.youtube) !== id ? current : {
      ...current,
      title: current.title || details.title || '',
      duration: current.duration || clock(details.seconds ?? 0),
    })
  }, [details, id, update])
  const set = (patch: Partial<VideoForm>) => update(current => ({ ...current, ...patch }))
  return <div className="vs-fields">
    <Thumbnail id={id} title={form.title} />
    <div className="ad-org-grid">
      <label>YouTube link<input required placeholder="https://youtu.be/…" value={form.youtube} onChange={e => set({ youtube: e.target.value })} />
        {form.youtube && !id && <small className="ad-error">This does not look like a YouTube video link.</small>}
        {details.status === 'reading' && <small className="ad-muted" role="status">Reading the title and length from YouTube…</small>}
        {details.status === 'done' && <small className="ad-muted" role="status">Title and length filled from YouTube ({clock(details.seconds ?? 0)}).</small>}
        {details.status === 'failed' && <small className="ad-muted" role="status">YouTube did not share the details. Type the title and length.</small>}</label>
      <label>Title<input required maxLength={180} value={form.title} onChange={e => set({ title: e.target.value })} /></label>
      <label>Length<input required placeholder="12:34" value={form.duration} onChange={e => set({ duration: e.target.value })} />
        <small className="ad-muted">Filled automatically. Students finish a video at 90% watched.</small></label>
    </div>
    <label>Summary (optional)<textarea rows={2} maxLength={2000} value={form.summary} onChange={e => set({ summary: e.target.value })} /></label>
    <label>Course module (optional)<select value={form.module_id ?? ''} onChange={e => set({ module_id: e.target.value ? Number(e.target.value) : null })}>
      <option value="">No module assigned</option>
      {modules.map(module => <option key={module.id} value={module.id}>Module {module.number}: {module.title}</option>)}
    </select></label>
    <label className="ad-org-check"><input type="checkbox" checked={form.is_published} onChange={e => set({ is_published: e.target.checked })} /> Show to students</label>
  </div>
}

function VideoRow({ video, index, count, modules, onSaved, onMove, onDeleted }: {
  video: Video; index: number; count: number; onSaved: (video: Video) => void; onMove: (from: number, to: number) => void; onDeleted: () => void
  modules: ModuleOption[]
}) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<VideoForm>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  async function send(body: Partial<VideoForm>) {
    setBusy(true)
    setError('')
    try {
      onSaved((await adminApi.patch<Video>(`/learning/videos/${video.id}/`, body)).data)
      setEditing(false)
    } catch (failure) {
      setError(problem(failure, 'The video was not saved.'))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await adminApi.delete(`/learning/videos/${video.id}/`)
      onDeleted()
    } catch (failure) {
      setError(problem(failure, 'The video was not deleted.'))
      setConfirm(false)
      setBusy(false)
    }
  }

  return <li className="vs-video">
    <div className="vs-video-head">
      <span className="vs-number">{index + 1}</span>
      <Thumbnail id={video.youtube_id} title={video.title} />
      <div className="vs-video-text">
        <strong>{video.title}</strong>
        <small className="ad-muted">{clock(video.duration_seconds)} · {video.learners} learner{video.learners === 1 ? '' : 's'} started</small>
        <span className={`ad-badge ${video.is_published ? 'st-paid' : 'st-pending'}`}>{video.is_published ? 'Visible' : 'Hidden'}</span>
      </div>
      <div className="vs-video-actions">
        <button type="button" className="ad-btn" disabled={busy || index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${video.title} up`}>↑</button>
        <button type="button" className="ad-btn" disabled={busy || index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${video.title} down`}>↓</button>
        <button type="button" className="ad-btn" disabled={busy} onClick={() => void send({ is_published: !video.is_published })}>{video.is_published ? 'Hide from students' : 'Show to students'}</button>
        <button type="button" className="ad-btn" disabled={busy} aria-expanded={editing} onClick={() => {
          setForm({ title: video.title, youtube: video.youtube_id, duration: clock(video.duration_seconds), summary: video.summary, is_published: video.is_published, module_id: video.module_id })
          setEditing(!editing)
        }}>Edit</button>
        {confirm ? <>
          <button type="button" className="ad-btn ad-btn-danger" disabled={busy} onClick={() => void remove()}>Confirm delete</button>
          <button type="button" className="ad-btn" onClick={() => setConfirm(false)}>Cancel</button>
        </> : <button type="button" className="ad-btn" disabled={busy} onClick={() => setConfirm(true)}>Delete</button>}
      </div>
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    {editing && form && <form className="vs-edit" onSubmit={event => { event.preventDefault(); void send(form) }}>
      <VideoFields form={form} modules={modules} update={change => setForm(current => current && change(current))} />
      <div className="ad-role-actions">
        <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save video'}</button>
        <button type="button" className="ad-btn" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>}
  </li>
}

export function VideoSeriesDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [course, setCourse] = useState<Course>()
  const [videos, setVideos] = useState<Video[]>([])
  const [modules, setModules] = useState<ModuleOption[]>([])
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState<VideoForm>(emptyVideo)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    adminApi.get<Course & { videos: Video[]; modules: ModuleOption[] }>(`/learning/series/${id}/`).then(({ data }) => {
      if (!active) return
      const { videos: list, ...rest } = data
      setCourse(rest)
      setModules(data.modules ?? [])
      setVideos(list)
    }).catch(failure => { if (active) setLoadError(problem(failure, 'This course could not be loaded.')) })
    return () => { active = false }
  }, [id, reload])

  async function add(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage(undefined)
    try {
      const { data } = await adminApi.post<Video & { course_went_live: boolean }>(`/learning/series/${id}/`, form)
      setForm({ ...emptyVideo, is_published: form.is_published })
      const live = data.course_went_live || course?.is_active
      setMessage({ text: !data.is_published ? `Added episode ${data.position} as hidden. Select Show to students when it is ready.`
        : live ? `Added episode ${data.position}. Students can watch it now in the portal and the app.`
        : `Added episode ${data.position}. Publish the course to show it to students.` })
      setReload(n => n + 1)
    } catch (failure) {
      setMessage({ text: problem(failure, 'The video was not added.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function move(from: number, to: number) {
    const ids = videos.map(v => v.id)
    const [item] = ids.splice(from, 1)
    ids.splice(to, 0, item)
    try {
      setVideos((await adminApi.post<Video[]>(`/learning/series/${id}/order/`, { ids })).data)
    } catch (failure) {
      setMessage({ text: problem(failure, 'The order was not saved.'), error: true })
      setReload(n => n + 1)
    }
  }

  async function publish(live: boolean) {
    setBusy(true)
    setMessage(undefined)
    try {
      const { data } = await adminApi.post<Course>(`/learning/series/${id}/publish/`, { live })
      setCourse(data)
      setMessage({ text: live ? 'The course is live. Learners can open it in the portal and the app.' : 'The course is offline. Learners can no longer open it.' })
    } catch (failure) {
      setMessage({ text: problem(failure, 'The course status was not changed.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function uploadCover(file?: File) {
    if (!file) return
    setBusy(true)
    setMessage(undefined)
    try {
      const data = new FormData()
      data.append('file', file)
      const result = await adminApi.put<Course>(`/learning/series/${id}/cover/`, data)
      setCourse(result.data)
      setMessage({ text: 'Course thumbnail saved. It now appears on the LMS and mobile app course and video cards.' })
    } catch (failure) {
      setMessage({ text: problem(failure, 'The thumbnail was not uploaded.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function removeCover() {
    setBusy(true)
    setMessage(undefined)
    try {
      await adminApi.delete(`/learning/series/${id}/cover/`)
      setCourse(current => current && { ...current, cover_url: null, cover_small_url: null })
      setMessage({ text: 'Course thumbnail removed.' })
    } catch (failure) {
      setMessage({ text: problem(failure, 'The thumbnail could not be removed.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function archiveSeries() {
    if (!course || !window.confirm(`Delete “${course.title}” from the active list and hide it from students? Learner progress and certificates are preserved, and you can restore it later.`)) return
    setBusy(true)
    setMessage(undefined)
    try {
      await adminApi.delete(`/learning/series/${id}/archive/`)
      navigate(ROOT)
    } catch (failure) {
      setMessage({ text: problem(failure, 'The course could not be removed.'), error: true })
      setBusy(false)
    }
  }

  if (loadError) return <><p className="ad-error" role="alert">{loadError}</p><Link to={ROOT}>Back to video series</Link></>
  if (!course) return <p role="status">Loading course…</p>
  const published = videos.filter(v => v.is_published).length
  return <>
    <p><Link to={ROOT}>← Video series</Link></p>
    <div className="vs-course-head">
      <div>
        <h1 className="ad-h1">{course.title}</h1>
        <p className="ad-muted">{course.category} · {published} of {videos.length} videos published · {course.requires_enrollment ? `Paid${course.commerce_course ? ` (${course.commerce_course})` : ' (commerce course not mapped)'}` : 'Free'}</p>
        <div className="vs-cover-editor">
          {course.cover_small_url || course.cover_url
            ? <img className="vs-thumb" src={course.cover_small_url || course.cover_url!} alt={`Course thumbnail: ${course.title}`} width={160} height={90} />
            : <span className="vs-thumb vs-thumb-empty">No course thumbnail</span>}
          <label className="ad-btn">{course.cover_url ? 'Replace thumbnail' : 'Upload thumbnail'}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { void uploadCover(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
          </label>
          {(course.cover_url || course.cover_small_url) && <button type="button" className="ad-btn" disabled={busy} onClick={() => void removeCover()}>Remove thumbnail</button>}
          <small className="ad-muted">JPEG, PNG or WebP · up to 5 MB · shown on the LMS and mobile app</small>
        </div>
      </div>
      <div className="vs-course-actions">
        <span className={`ad-badge ${course.is_active ? 'st-paid' : 'st-pending'}`}>{course.is_active ? 'Live' : 'Offline'}</span>
        {course.can_publish && (course.is_active
          ? <button type="button" className="ad-btn" disabled={busy} onClick={() => void publish(false)}>Take offline</button>
          : <button type="button" className="ad-btn ad-btn-primary" disabled={busy || course.publish_blockers.length > 0} onClick={() => void publish(true)}>Publish course</button>)}
        {!course.is_archived && course.can_delete && <button type="button" className="ad-btn ad-btn-danger" disabled={busy} onClick={() => void archiveSeries()}>{busy ? 'Removing…' : 'Delete series'}</button>}
        {course.is_active && <a className="ad-btn" href={`${SITE_URL}/lms/videos/${course.slug}`} target="_blank" rel="noopener noreferrer">Learner view ↗</a>}
      </div>
    </div>
    {course.videos_published > 0 && course.lessons_total > course.lessons_published &&
      <p className="ad-notice" role="status">Published videos can go live now. Unpublished lessons stay hidden from learners until they are ready.</p>}
    {!course.is_active && course.publish_blockers.length > 0 && <p className="ad-notice" role="status">Before publishing: {course.publish_blockers.join(' ')}</p>}
    {!course.can_publish && <p className="ad-muted">Publishing a course needs the course change and lesson publication permissions.</p>}
    {message && <p className={message.error ? 'ad-error' : 'ad-notice ok'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}

    <form className="ad-org-form" onSubmit={add}>
      <h2>Add a video</h2>
      <VideoFields form={form} modules={modules} update={setForm} />
      <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add to series'}</button>
    </form>

    <section className="ad-org-form" aria-labelledby="episodes-heading">
      <h2 id="episodes-heading">Episodes</h2>
      <p className="ad-muted">Students watch in this order; each episode unlocks after the previous one. A video that students have started can be hidden but not deleted.</p>
      {videos.length ? <ol className="vs-videos">{videos.map((video, index) => <VideoRow key={video.id} video={video} index={index} count={videos.length} modules={modules}
        onMove={(from, to) => void move(from, to)} onDeleted={() => setReload(n => n + 1)}
        onSaved={saved => { setVideos(list => list.map(v => (v.id === saved.id ? saved : v))); setReload(n => n + 1) }} />)}</ol>
        : <p className="ad-muted">No videos yet. Add the first episode above.</p>}
    </section>
  </>
}
