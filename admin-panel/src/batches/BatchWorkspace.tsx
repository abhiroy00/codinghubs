import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { workspaceApi, type Paged } from '../api'
import './batch-workspace.css'

const djangoAdmin = import.meta.env.DEV ? 'http://127.0.0.1:8000/admin/' : '/admin/'
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const marks = ['present', 'absent', 'late', 'excused'] as const
type Mark = typeof marks[number]

interface Batch {
  id: number
  name: string
  course_title: string
  mode: 'online' | 'offline'
  is_active: boolean
  trainer: string
  classroom: { name: string; address: string } | null
}

interface Session {
  id: number
  title: string
  starts_at: string
  ends_at: string
  cancelled: boolean
  join_url: string | null
}

interface Attendance { status: Mark; marked_at: string }
interface RosterRow { membership_id: number; student_name: string; attendance: Attendance | null }
interface Roster extends Paged<RosterRow> {
  can_mark: boolean
  session_title: string
  attendance_totals: Record<Mark | 'unmarked', number>
}

interface Overview { online: number; offline: number; upcoming: number }
interface Educator { id: number; username: string; name: string; email: string; is_active: boolean }

function failureMessage(error: unknown) {
  const status = (error as { response?: { status?: number } }).response?.status
  if (status === 403 || status === 404) return 'This workspace item is unavailable for your account.'
  if (status === 429) return 'Too many requests. Try again shortly.'
  return 'The request could not be completed. Please try again.'
}

function useWorkspaceData<T>(path: string) {
  const [revision, setRevision] = useState(0)
  const key = `${path}:${revision}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>()
  useEffect(() => {
    let active = true
    workspaceApi.get<T>(path).then(({ data }) => {
      if (active) setResult({ key, data })
    }).catch((error: unknown) => {
      if (active) setResult({ key, error: failureMessage(error) })
    })
    return () => { active = false }
  }, [path, key])
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    loading: result?.key !== key,
    reload: () => setRevision(value => value + 1),
  }
}

function Status({ loading, error, reload }: { loading: boolean; error?: string; reload: () => void }) {
  if (loading) return <p role="status">Loading…</p>
  if (!error) return null
  return <div className="ad-error"><p role="alert">{error}</p><button className="ad-btn" onClick={reload}>Try again</button></div>
}

function Pager({ page, setPage, data }: { page: number; setPage: (page: number) => void; data: Paged<unknown> }) {
  if (page === 1 && !data.next) return null
  return <nav className="ad-pager" aria-label="Pages">
    <span>Page {page} · {data.count} records</span>
    <div>
      <button className="ad-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="ad-btn" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  </nav>
}

function Metrics({ values }: { values: Record<string, number> }) {
  return <dl className="bw-metrics">
    {Object.entries(values).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>
}

export function BatchDirectory({ root, staff = false }: { root: string; staff?: boolean }) {
  const [mode, setMode] = useState('')
  const [page, setPage] = useState(1)
  const summary = useWorkspaceData<Overview>('/batches/overview/')
  const query = new URLSearchParams({ managed: '1', page: String(page) })
  if (mode) query.set('mode', mode)
  const batches = useWorkspaceData<Paged<Batch>>(`/batches/?${query}`)
  return <div className="bw-page">
    <h1>{staff ? 'Batch operations' : 'Assigned batches'}</h1>
    <Status {...summary} />
    {summary.data && <Metrics values={{ 'Active online': summary.data.online, 'Active offline': summary.data.offline, 'Upcoming sessions': summary.data.upcoming }} />}
    {staff && <nav className="bw-actions" aria-label="Batch administration">
      <a className="ad-btn" href={`${djangoAdmin}batches/batch/`}>Manage batches</a>
      <a className="ad-btn" href={`${djangoAdmin}batches/classroom/`}>Classrooms</a>
      <a className="ad-btn" href={`${djangoAdmin}batches/batchmembership/`}>Student allocations</a>
      <a className="ad-btn" href={`${djangoAdmin}batches/session/`}>Schedule sessions</a>
    </nav>}
    <label className="bw-field">Delivery mode
      <select className="ad-input" value={mode} onChange={event => { setMode(event.target.value); setPage(1) }}>
        <option value="">All modes</option><option value="online">Online</option><option value="offline">Offline</option>
      </select>
    </label>
    <Status {...batches} />
    {batches.data && <>
      {batches.data.results.length ? <ul className="bw-grid">
        {batches.data.results.map(batch => <li className="ad-panel" key={batch.id}>
          <h2><Link to={`${root}/${batch.id}`}>{batch.name}</Link></h2>
          <p>{batch.course_title}</p>
          <p>{batch.mode === 'online' ? 'Online' : 'Offline'} · {batch.is_active ? 'Active' : 'Archived'}</p>
          <p>Trainer {batch.trainer}</p>
          {batch.classroom && <p>{batch.classroom.name} · {batch.classroom.address}</p>}
          <Link className="ad-btn" to={`${root}/${batch.id}`}>View timetable</Link>
        </li>)}
      </ul> : <p>No batches match this view.</p>}
      <Pager data={batches.data} page={page} setPage={setPage} />
    </>}
  </div>
}

export function BatchTimetable({ root }: { root: string }) {
  const { batchId } = useParams()
  return <Timetable key={batchId} root={root} batchId={batchId} />
}

function Timetable({ root, batchId }: { root: string; batchId?: string }) {
  const [page, setPage] = useState(1)
  const sessions = useWorkspaceData<Paged<Session>>(`/batches/${batchId}/sessions/?page=${page}`)
  return <div className="bw-page">
    <Link to={root}>Back to batches</Link>
    <h1>Batch timetable</h1>
    <p>Times shown in India Standard Time.</p>
    <Status {...sessions} />
    {sessions.data && <>
      {sessions.data.results.length ? <ul className="bw-grid">
        {sessions.data.results.map(session => <li className="ad-panel" key={session.id}>
          <h2>{session.title}</h2>
          <p>{dateFormat.format(new Date(session.starts_at))} to {dateFormat.format(new Date(session.ends_at))}</p>
          {session.cancelled && <p>Cancelled</p>}
          <div className="bw-actions">
            <Link className="ad-btn" to={`${root}/${batchId}/sessions/${session.id}`}>Roster and attendance</Link>
            {!session.cancelled && session.join_url?.startsWith('https://') &&
              <a className="ad-btn" href={session.join_url} target="_blank" rel="noreferrer">Open meeting</a>}
          </div>
        </li>)}
      </ul> : <p>No sessions have been scheduled.</p>}
      <Pager data={sessions.data} page={page} setPage={setPage} />
    </>}
  </div>
}

export function SessionRoster({ root }: { root: string }) {
  const { batchId, sessionId } = useParams()
  return <RosterScreen key={sessionId} root={root} batchId={batchId} sessionId={sessionId} />
}

function RosterScreen({ root, batchId, sessionId }: { root: string; batchId?: string; sessionId?: string }) {
  const [page, setPage] = useState(1)
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState<number>()
  const [message, setMessage] = useState<{ text: string; error: boolean }>()
  const roster = useWorkspaceData<Roster>(`/sessions/${sessionId}/roster/?page=${page}`)

  async function save(event: FormEvent, row: RosterRow) {
    event.preventDefault()
    const status = drafts[row.membership_id]
    if (!status || saving !== undefined || status === row.attendance?.status) return
    setSaving(row.membership_id)
    setMessage(undefined)
    try {
      await workspaceApi.put(`/sessions/${sessionId}/attendance/${row.membership_id}/`, { status })
      setDrafts(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => Number(id) !== row.membership_id)))
      setMessage({ text: `Attendance saved for ${row.student_name}.`, error: false })
      roster.reload()
    } catch (error) {
      setMessage({ text: failureMessage(error), error: true })
    } finally {
      setSaving(undefined)
    }
  }

  return <div className="bw-page">
    <Link to={`${root}/${batchId}`}>Back to timetable</Link>
    <h1>{roster.data?.session_title ?? 'Session attendance'}</h1>
    {message && <p className={message.error ? 'ad-error' : 'ad-notice'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    <Status {...roster} />
    {roster.data && <>
      <Metrics values={Object.fromEntries(Object.entries(roster.data.attendance_totals).map(([name, count]) => [name[0].toUpperCase() + name.slice(1), count]))} />
      {roster.data.results.length ? <div className="ad-tablewrap"><table className="ad-table">
        <thead><tr><th scope="col">Student</th><th scope="col">Attendance</th>{roster.data.can_mark && <th scope="col">Update</th>}</tr></thead>
        <tbody>{roster.data.results.map(row => {
          const value = drafts[row.membership_id] ?? row.attendance?.status ?? ''
          return <tr key={row.membership_id}>
            <th scope="row">{row.student_name}</th><td>{row.attendance?.status ?? 'Unmarked'}</td>
            {roster.data?.can_mark && <td><form className="bw-actions" onSubmit={event => void save(event, row)}>
              <select className="ad-input" aria-label={`Attendance for ${row.student_name}`}
                value={value} disabled={saving !== undefined}
                onChange={event => setDrafts(previous => ({ ...previous, [row.membership_id]: event.target.value }))}>
                <option value="" disabled>Select status</option>{marks.map(mark => <option key={mark} value={mark}>{mark}</option>)}
              </select>
              <button className="ad-btn" disabled={!value || value === row.attendance?.status || saving !== undefined}>
                {saving === row.membership_id ? 'Saving…' : 'Save'}
              </button>
            </form></td>}
          </tr>
        })}</tbody>
      </table></div> : <p>No students were allocated to this session.</p>}
      <Pager data={roster.data} page={page} setPage={setPage} />
    </>}
  </div>
}

export function EducatorDirectory() {
  const [page, setPage] = useState(1)
  const directory = useWorkspaceData<Paged<Educator>>(`/educators/?page=${page}`)
  return <div className="bw-page">
    <h1>Educators</h1>
    <a className="ad-btn" href={`${djangoAdmin}auth/group/`}>Manage educator membership</a>
    <Status {...directory} />
    {directory.data && <>
      {directory.data.results.length ? <div className="ad-tablewrap"><table className="ad-table">
        <thead><tr><th scope="col">Educator</th><th scope="col">Email</th><th scope="col">Status</th></tr></thead>
        <tbody>{directory.data.results.map(user => <tr key={user.id}>
          <td><a href={`${djangoAdmin}accounts/user/${user.id}/change/`}>{user.name || user.username}</a></td>
          <td>{user.email || '—'}</td><td>{user.is_active ? 'Active' : 'Inactive'}</td>
        </tr>)}</tbody>
      </table></div> : <p>No accounts are in the Educators group.</p>}
      <Pager data={directory.data} page={page} setPage={setPage} />
    </>}
  </div>
}
