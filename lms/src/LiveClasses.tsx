import { useState } from 'react'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'
import { Badge, EmptyState, PageHeader, PortalIcon } from './portal-visuals'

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
const dayPart = (date: string, part: 'day' | 'month' | 'weekday') =>
  new Intl.DateTimeFormat('en-IN', { [part]: part === 'day' ? 'numeric' : 'short', timeZone: 'Asia/Kolkata' }).format(new Date(date))
const joinStates: Record<LiveClass['join_state'], { label: string; tone: 'success' | 'info' | 'neutral' | 'danger' }> = {
  available: { label: 'Live now', tone: 'success' },
  upcoming: { label: 'Upcoming', tone: 'info' },
  ended: { label: 'Ended', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  in_person: { label: 'In person', tone: 'info' },
  no_link: { label: 'Link pending', tone: 'neutral' },
}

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
  const state = joinStates[item.join_state] ?? joinStates.no_link
  return <article className="lp-class-card">
    <div className="lp-date-block" aria-hidden="true"><small>{dayPart(item.starts_at, 'weekday')}</small><strong>{dayPart(item.starts_at, 'day')}</strong><small>{dayPart(item.starts_at, 'month')}</small></div>
    <div className="lp-class-body">
      <div className="lp-class-top"><h3>{item.title}</h3><Badge tone={state.tone}>{state.label}</Badge></div>
      <p className="lp-class-meta">
        <span><PortalIcon name="clock" /><time dateTime={item.starts_at}>{time(item.starts_at)} IST</time></span>
        <span><PortalIcon name="layers" />{item.batch}</span>
        {item.classroom ? <span><PortalIcon name="map" />{item.classroom.name} · {item.classroom.address}</span>
          : <span><PortalIcon name="video" />{item.provider ?? 'Meeting link pending'}</span>}
      </p>
      {item.mode === 'online' && item.join_state !== 'ended' && item.join_state !== 'cancelled' && <div className="lp-card-actions">
        <button className="lp-button" onClick={() => void join()} disabled={busy}>{busy ? 'Checking access…' : 'Join class'}</button>
      </div>}
      {message && <p role="status" className="lp-muted">{message}</p>}
    </div>
  </article>
}

function Pager({ page, data, setPage }: { page: number; data: Page<unknown>; setPage: (next: number) => void }) {
  if (!data.previous && !data.next) return null
  return <nav className="lp-pager" aria-label="Pages">
    <button className="lp-button lp-secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button>
    <span>Page {page}</span>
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

  const unread = inbox.data?.unread_count ?? 0
  return <div className="lp-page">
    <PageHeader title="Classes">Your live and classroom timetable, join links and class notices. Times are in IST.</PageHeader>
    <h2 className="lp-subhead">Upcoming timetable</h2>
    <RequestStatus {...classes} />
    {classes.data && <>
      {classes.data.results.length ? <div className="lp-class-list">{classes.data.results.map(item => <ClassCard key={item.id} item={item} />)}</div>
        : <EmptyState icon="calendar" title="No upcoming classes">When your batch schedules a class it will appear here, and joining opens 15 minutes before it starts.</EmptyState>}
      <Pager page={classesPage} data={classes.data} setPage={setClassesPage} />
    </>}
    <div className="lp-section-heading">
      <h2 className="lp-subhead">Notifications {unread > 0 && <Badge tone="warning">{unread} unread</Badge>}</h2>
      {preferences.data && (preferences.data.email_available || preferences.data.email_enabled) &&
        <label className="lp-switch">
          <input type="checkbox" role="switch" checked={preferences.data.email_enabled} disabled={saving}
            onChange={event => void toggleEmail(event.target.checked)} />
          <span aria-hidden="true" />Class emails
        </label>}
    </div>
    {error && <p role="alert" className="lp-field-error">{error}</p>}
    <RequestStatus {...preferences} />
    <RequestStatus {...inbox} />
    {inbox.data && <>
      {inbox.data.results.length ? <ul className="lp-item-rows">{inbox.data.results.map(item =>
        <li key={item.id} className={item.read_at ? undefined : 'lp-unread'}>
          <span className="lp-row-icon"><PortalIcon name="bell" /></span>
          <span><strong>{item.label}</strong>{item.title} · {time(item.starts_at)} IST<small>Sent {time(item.created_at)} IST</small></span>
          {!item.read_at ? <button className="lp-button lp-secondary" disabled={marking !== undefined}
            onClick={() => void markRead(item.id)}>{marking === item.id ? 'Marking…' : 'Mark as read'}</button> : <Badge>Read</Badge>}
        </li>)}</ul> : <EmptyState icon="bell" title="No class notifications yet">Reminders and schedule changes for your batches will show up here.</EmptyState>}
      <Pager page={inboxPage} data={inbox.data} setPage={setInboxPage} />
    </>}
  </div>
}
