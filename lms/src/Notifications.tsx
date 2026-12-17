import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'
import type { Inbox } from './LiveClasses'
import { notifyNotificationStateChanged } from './notification-events'

type LearningNotice = {
  id: number
  kind: string
  title: string
  lesson: string
  doubt_id: string
  announcement_id?: number | null
  created_at: string
  read_at: string | null
}
type LearningInbox = { count: number; results: LearningNotice[]; previous: string | null; next: string | null; unread_count: number }

const timestamp = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
})
const classDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata',
})

export function NotificationsPage() {
  const [classPage, setClassPage] = useState(1)
  const [learningPage, setLearningPage] = useState(1)
  const [saving, setSaving] = useState<string>()
  const [error, setError] = useState('')
  const classes = usePortalData<Inbox>(`/lms/v1/notifications/?page=${classPage}`)
  const learning = usePortalData<LearningInbox>(`/learning/doubt-notifications/?page=${learningPage}`)

  const rows = useMemo(() => [
    ...(classes.data?.results ?? []).map(item => ({
      key: `class-${item.id}`, id: item.id, title: item.title, kind: item.label,
      at: item.created_at, read: !!item.read_at,
      to: `/lms/classes?session=${item.session_id}&date=${encodeURIComponent(classDate.format(new Date(item.starts_at)))}`,
      channel: 'class' as const,
    })),
    ...(learning.data?.results ?? []).map(item => ({
      key: `learning-${item.id}`, id: item.id, title: item.title,
      kind: item.announcement_id ? 'Announcement' : item.kind.replaceAll('_', ' '), at: item.created_at,
      read: !!item.read_at,
      to: item.announcement_id
        ? `/lms/discussions?tab=announcements&announcement=${item.announcement_id}`
        : `/lms/discussions?tab=discussions&doubt=${encodeURIComponent(item.doubt_id)}`,
      channel: 'learning' as const,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)), [classes.data, learning.data])

  async function markRead(row: typeof rows[number]) {
    if (row.read || saving) return
    setSaving(row.key); setError('')
    try {
      if (row.channel === 'class') await api.post(`/lms/v1/notifications/${row.id}/read/`)
      else await api.post(`/learning/doubt-notifications/${row.id}/read/`)
      notifyNotificationStateChanged()
      if (row.channel === 'class') classes.retry()
      else learning.retry()
    } catch {
      setError('This notification could not be marked as read. Try again.')
    } finally { setSaving(undefined) }
  }

  return <div className="lp-page lp-notifications-page">
    <header className="lp-page-header"><p className="lp-eyebrow">YOUR LEARNING</p><h1>Notifications</h1>
      <p>Class updates, announcements and discussion replies for your account.</p></header>
    {error && <p role="alert" className="lp-field-error">{error}</p>}
    <RequestStatus loading={classes.loading || learning.loading} error={!!classes.error || !!learning.error}
      retry={() => { classes.retry(); learning.retry() }} />
    {!classes.loading && !learning.loading && rows.length === 0 && !classes.error && !learning.error &&
      <section className="lp-panel lp-notifications-empty"><h2>You’re all caught up</h2><p>New class notices and learning updates will appear here.</p></section>}
    {!!rows.length && <section className="lp-panel lp-notifications-list" aria-label="All notifications">
      {rows.map(row => <article key={row.key} className={`lp-notification-row${row.read ? '' : ' is-unread'}`}>
        <div><span className="lp-notification-kind">{row.kind}</span><h2><Link to={row.to}>{row.title}</Link></h2>
          <time dateTime={row.at}>{timestamp.format(new Date(row.at))} IST</time></div>
        <div className="lp-notification-actions">
          {!row.read && <button type="button" className="lp-button lp-secondary" disabled={!!saving} onClick={() => void markRead(row)}>
            {saving === row.key ? 'Saving…' : 'Mark as read'}</button>}
          <Link className="lp-button lp-secondary" to={row.to}>{row.channel === 'class' ? 'Open class' : row.kind === 'Announcement' ? 'Open announcement' : 'Open discussion'}</Link>
        </div>
      </article>)}
      <nav className="lp-notifications-pagers" aria-label="Notification pages">
        <div><span>Class notices</span><button type="button" disabled={!classes.data?.previous} onClick={() => setClassPage(page => Math.max(1, page - 1))}>Previous</button>
          <button type="button" disabled={!classes.data?.next} onClick={() => setClassPage(page => page + 1)}>Next</button></div>
        <div><span>Learning updates</span><button type="button" disabled={!learning.data?.previous} onClick={() => setLearningPage(page => Math.max(1, page - 1))}>Previous</button>
          <button type="button" disabled={!learning.data?.next} onClick={() => setLearningPage(page => page + 1)}>Next</button></div>
      </nav>
    </section>}
    <p className="lp-notifications-footer"><Link to="/lms/classes">View class timetable</Link><span> · </span><Link to="/lms/discussions?tab=announcements">Browse announcements</Link></p>
  </div>
}
