import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi } from '../api'
import { SITE_URL } from '../content/liveUrl'

interface Course {
  id: number
  slug: string
  title: string
  category: string
  summary: string
  is_active: boolean
  requires_enrollment: boolean
  commerce_course: string | null
  videos_total: number
  videos_published: number
  lessons_total: number
  lessons_published: number
  publish_blockers: string[]
  can_publish?: boolean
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
}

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
    <p className="ad-muted">Creates an offline, free course. Add videos, then publish it. Paid access and pricing are set in Django admin.</p>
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

  useEffect(() => {
    let active = true
    adminApi.get<Course[]>('/learning/series/').then(r => { if (active) setRows(r.data) })
      .catch(failure => { if (active) setError(problem(failure, 'Courses could not be loaded.')) })
    return () => { active = false }
  }, [reload])

  return <>
    <h1 className="ad-h1">Video series</h1>
    <p className="ad-muted">Upload each video to YouTube (Unlisted for paid courses), then add its link here. Published videos of a live course appear in the student portal and the mobile app.</p>
    <NewSeries onCreated={course => { setNotice(`${course.title} created. Add its videos below.`); setReload(n => n + 1) }} />
    {notice && <p className="ad-notice ok" role="status">{notice}</p>}
    {error && <p className="ad-error" role="alert">{error}</p>}
    <div className="ad-tablewrap">
      <table className="ad-table">
        <thead><tr><th>Course</th><th>Status</th><th>Videos</th><th>Access</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows?.map(course => <tr key={course.id}>
            <td><Link to={`${ROOT}/${course.id}`}>{course.title}</Link><br /><small className="ad-muted">{course.category}</small></td>
            <td><span className={`ad-badge ${course.is_active ? 'st-paid' : 'st-pending'}`}>{course.is_active ? 'Live' : 'Offline'}</span></td>
            <td>{course.videos_published} published{course.videos_total > course.videos_published && ` · ${course.videos_total - course.videos_published} draft`}</td>
            <td>{course.requires_enrollment ? `Paid${course.commerce_course ? ` · ${course.commerce_course}` : ' · not mapped'}` : 'Free'}</td>
            <td className="nowrap"><Link className="ad-btn" to={`${ROOT}/${course.id}`}>Manage videos</Link></td>
          </tr>)}
          {rows && rows.length === 0 && <tr><td colSpan={5} className="ad-muted">No courses yet. Create the first series above.</td></tr>}
        </tbody>
      </table>
    </div>
    {!rows && !error && <p role="status">Loading courses…</p>}
  </>
}

interface VideoForm { title: string; youtube: string; duration: string; summary: string; is_published: boolean }
const emptyVideo: VideoForm = { title: '', youtube: '', duration: '', summary: '', is_published: true }

function VideoFields({ form, set }: { form: VideoForm; set: (form: VideoForm) => void }) {
  const id = previewId(form.youtube)
  return <div className="vs-fields">
    <Thumbnail id={id} title={form.title} />
    <div className="ad-org-grid">
      <label>YouTube link<input required placeholder="https://youtu.be/…" value={form.youtube} onChange={e => set({ ...form, youtube: e.target.value })} />
        {form.youtube && !id && <small className="ad-error">This does not look like a YouTube video link.</small>}</label>
      <label>Title<input required maxLength={180} value={form.title} onChange={e => set({ ...form, title: e.target.value })} /></label>
      <label>Duration<input required placeholder="12:34" value={form.duration} onChange={e => set({ ...form, duration: e.target.value })} />
        <small className="ad-muted">mm:ss, hh:mm:ss or seconds. Learners complete a video at 90% watched.</small></label>
    </div>
    <label>Summary (optional)<textarea rows={2} maxLength={2000} value={form.summary} onChange={e => set({ ...form, summary: e.target.value })} /></label>
    <label className="ad-org-check"><input type="checkbox" checked={form.is_published} onChange={e => set({ ...form, is_published: e.target.checked })} /> Published (visible to learners when the course is live)</label>
  </div>
}

function VideoRow({ video, index, count, onSaved, onMove, onDeleted }: {
  video: Video; index: number; count: number; onSaved: (video: Video) => void; onMove: (from: number, to: number) => void; onDeleted: () => void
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
        <span className={`ad-badge ${video.is_published ? 'st-paid' : 'st-pending'}`}>{video.is_published ? 'Published' : 'Draft'}</span>
      </div>
      <div className="vs-video-actions">
        <button type="button" className="ad-btn" disabled={busy || index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${video.title} up`}>↑</button>
        <button type="button" className="ad-btn" disabled={busy || index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${video.title} down`}>↓</button>
        <button type="button" className="ad-btn" disabled={busy} onClick={() => void send({ is_published: !video.is_published })}>{video.is_published ? 'Unpublish' : 'Publish'}</button>
        <button type="button" className="ad-btn" disabled={busy} aria-expanded={editing} onClick={() => {
          setForm({ title: video.title, youtube: video.youtube_id, duration: clock(video.duration_seconds), summary: video.summary, is_published: video.is_published })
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
      <VideoFields form={form} set={setForm} />
      <div className="ad-role-actions">
        <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save video'}</button>
        <button type="button" className="ad-btn" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>}
  </li>
}

export function VideoSeriesDetail() {
  const { id = '' } = useParams()
  const [course, setCourse] = useState<Course>()
  const [videos, setVideos] = useState<Video[]>([])
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState<VideoForm>(emptyVideo)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    adminApi.get<Course & { videos: Video[] }>(`/learning/series/${id}/`).then(({ data }) => {
      if (!active) return
      const { videos: list, ...rest } = data
      setCourse(rest)
      setVideos(list)
    }).catch(failure => { if (active) setLoadError(problem(failure, 'This course could not be loaded.')) })
    return () => { active = false }
  }, [id, reload])

  async function add(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage(undefined)
    try {
      const { data } = await adminApi.post<Video>(`/learning/series/${id}/`, form)
      setForm({ ...emptyVideo, is_published: form.is_published })
      setMessage({ text: `Added episode ${data.position}: ${data.title}.` })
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

  if (loadError) return <><p className="ad-error" role="alert">{loadError}</p><Link to={ROOT}>Back to video series</Link></>
  if (!course) return <p role="status">Loading course…</p>
  const published = videos.filter(v => v.is_published).length
  return <>
    <p><Link to={ROOT}>← Video series</Link></p>
    <div className="vs-course-head">
      <div>
        <h1 className="ad-h1">{course.title}</h1>
        <p className="ad-muted">{course.category} · {published} of {videos.length} videos published · {course.requires_enrollment ? `Paid${course.commerce_course ? ` (${course.commerce_course})` : ' (commerce course not mapped)'}` : 'Free'}</p>
      </div>
      <div className="vs-course-actions">
        <span className={`ad-badge ${course.is_active ? 'st-paid' : 'st-pending'}`}>{course.is_active ? 'Live' : 'Offline'}</span>
        {course.can_publish && (course.is_active
          ? <button type="button" className="ad-btn" disabled={busy} onClick={() => void publish(false)}>Take offline</button>
          : <button type="button" className="ad-btn ad-btn-primary" disabled={busy || course.publish_blockers.length > 0} onClick={() => void publish(true)}>Publish course</button>)}
        {course.is_active && <a className="ad-btn" href={`${SITE_URL}/lms/videos/${course.slug}`} target="_blank" rel="noopener noreferrer">Learner view ↗</a>}
      </div>
    </div>
    {!course.is_active && course.publish_blockers.length > 0 && <p className="ad-notice" role="status">Before publishing: {course.publish_blockers.join(' ')}</p>}
    {!course.can_publish && <p className="ad-muted">Publishing a course needs the course change and lesson publication permissions.</p>}
    {message && <p className={message.error ? 'ad-error' : 'ad-notice ok'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}

    <form className="ad-org-form" onSubmit={add}>
      <h2>Add a video</h2>
      <VideoFields form={form} set={setForm} />
      <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add to series'}</button>
    </form>

    <section className="ad-org-form" aria-labelledby="episodes-heading">
      <h2 id="episodes-heading">Episodes</h2>
      <p className="ad-muted">Learners watch in this order; each episode unlocks after the previous one. Videos that learners have started can be unpublished but not deleted.</p>
      {videos.length ? <ol className="vs-videos">{videos.map((video, index) => <VideoRow key={video.id} video={video} index={index} count={videos.length}
        onMove={(from, to) => void move(from, to)} onDeleted={() => setReload(n => n + 1)}
        onSaved={saved => { setVideos(list => list.map(v => (v.id === saved.id ? saved : v))); setReload(n => n + 1) }} />)}</ol>
        : <p className="ad-muted">No videos yet. Add the first episode above.</p>}
    </section>
  </>
}
