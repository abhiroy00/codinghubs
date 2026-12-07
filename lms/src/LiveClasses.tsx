import { useState } from 'react'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'

interface LiveClass {
  id: number; title: string; batch: string; starts_at: string; mode: string; provider: string | null;
  classroom: { name: string; address: string } | null; join_url: string | null;
  join_state: 'available' | 'upcoming' | 'ended' | 'cancelled' | 'in_person' | 'no_link';
}
interface Notice { id: number; label: string; title: string; created_at: string; starts_at: string; read_at: string | null }
interface Page<T> { results: T[]; previous: string | null; next: string | null }
export interface Inbox extends Page<Notice> { unread_count: number }
interface Preferences { email_enabled: boolean; email_available: boolean }
const format = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const time = (date: string) => format.format(new Date(date))

function ClassCard({ item }: { item: LiveClass }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function join() {
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.get<LiveClass>(`/lms/v1/sessions/${item.id}/join/`)
      if (data.join_url && /^https:\/\//i.test(data.join_url)) {
        window.location.assign(data.join_url)
      } else {
        setMessage(data.join_state === 'upcoming' ? 'Joining opens 15 minutes before class.' : 'This meeting is unavailable.')
      }
    } catch {
      setMessage('Unable to open this meeting. Refresh your timetable and try again.')
    } finally { setBusy(false) }
  }
  return <article className="lp-panel">
    <h3>{item.title}</h3>
    <p>{time(item.starts_at)} IST · {item.batch}</p>
    {item.classroom ? <p>{item.classroom.name} · {item.classroom.address}</p>
      : <p>{item.provider ?? 'Meeting link pending'}</p>}
    {item.mode === 'online' && <button className="lp-button" onClick={() => void join()} disabled={busy}>
      {busy ? 'Checking access…' : 'Join class'}
    </button>}
    {message && <p role="status">{message}</p>}
  </article>
}

function Pager({ page, data, setPage }: { page: number; data: Page<unknown>; setPage: (next: number) => void }) {
  if (!data.previous && !data.next) return null
  return <nav className="lp-actions" aria-label="Pages">
    <button className="lp-button lp-secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button>
    <button className="lp-button lp-secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button>
  </nav>
}

export function LiveClasses() {
  const [classesPage, setClassesPage] = useState(1)
  const [inboxPage, setInboxPage] = useState(1)
  const classes = usePortalData<Page<LiveClass>>(`/lms/v1/classes/?page=${classesPage}`)
  const inbox = usePortalData<Inbox>(`/lms/v1/notifications/?page=${inboxPage}`)
  const preferences = usePortalData<Preferences>('/lms/v1/notifications/settings/')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [marking, setMarking] = useState<number>()

  async function markRead(id: number) {
    setMarking(id)
    setError('')
    try {
      await api.post(`/lms/v1/notifications/${id}/read/`)
      inbox.retry()
    } catch { setError('The notification could not be marked read. Try again.') }
    finally { setMarking(undefined) }
  }

  async function toggleEmail(enabled: boolean) {
    setSaving(true)
    setError('')
    try {
      await api.patch('/lms/v1/notifications/settings/', { email_enabled: enabled })
      preferences.retry()
    } catch { setError('Email preferences could not be saved. Try again.') }
    finally { setSaving(false) }
  }

  return <div className="lp-page">
    <h1>Classes</h1>
    <h2>Upcoming timetable</h2>
    <RequestStatus {...classes} />
    {classes.data && <>
      {classes.data.results.length ? <div className="lp-grid">{classes.data.results.map(item => <ClassCard key={item.id} item={item} />)}</div>
        : <p>No upcoming classes are scheduled.</p>}
      <Pager page={classesPage} data={classes.data} setPage={setClassesPage} />
    </>}
    <h2>Notifications {inbox.data?.unread_count ? `(${inbox.data.unread_count} unread)` : ''}</h2>
    {error && <p role="alert">{error}</p>}
    <RequestStatus {...preferences} />
    {preferences.data && (preferences.data.email_available || preferences.data.email_enabled) &&
      <button className="lp-button lp-secondary" disabled={saving}
        onClick={() => void toggleEmail(!preferences.data?.email_enabled)}>
        {preferences.data.email_enabled ? 'Turn off class emails' : 'Turn on class emails'}
      </button>}
    <RequestStatus {...inbox} />
    {inbox.data && <>
      {inbox.data.results.length ? <div className="lp-grid">{inbox.data.results.map(item =>
        <article className="lp-panel" key={item.id}>
          <h3>{item.label}</h3><p>{item.title} · {time(item.starts_at)} IST</p>
          <p>{time(item.created_at)} IST</p>
          {!item.read_at && <button className="lp-button lp-secondary" disabled={marking !== undefined}
            onClick={() => void markRead(item.id)}>Mark as read</button>}
        </article>)}</div> : <p>No class notifications yet.</p>}
      <Pager page={inboxPage} data={inbox.data} setPage={setInboxPage} />
    </>}
  </div>
}
