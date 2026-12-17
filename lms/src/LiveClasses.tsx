import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, usePortalData } from './portal-data'
import { Badge, PageHeader, PortalIcon } from './portal-visuals'
import { notifyNotificationStateChanged } from './notification-events'

type Scope = 'upcoming' | 'past'
type JoinState = 'available' | 'upcoming' | 'ended' | 'cancelled' | 'in_person' | 'no_link'
interface LiveClass {
  id: number
  title: string
  batch: string
  batch_id: number
  course_id: number
  course_title: string
  course_slug: string
  instructor: string
  starts_at: string
  ends_at: string
  join_opens_at: string
  mode: 'online' | 'offline'
  provider: string | null
  classroom: { name: string; address: string } | null
  join_url: string | null
  join_state: JoinState
  attendance: { status: string; marked_at: string } | null
}
interface BatchOption {
  id: number
  name: string
  course_slug: string
  course_title: string
  mode: 'online' | 'offline'
  is_active: boolean
  trainer: string
  classroom: { name: string; address: string } | null
}
interface Notice { id: number; session_id: number; label: string; title: string; created_at: string; starts_at: string; read_at: string | null }
interface Page<T> { count: number; results: T[]; previous: string | null; next: string | null }
export interface Inbox extends Page<Notice> { unread_count: number }
interface Preferences { email_enabled: boolean; email_available: boolean }

const IST = 'Asia/Kolkata'
const fullDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: IST })
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: IST })
const timeFormat = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: IST })
const dateKeyFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: IST })
const time = (value: string) => timeFormat.format(new Date(value))
const dateKey = (value: Date) => dateKeyFormat.format(value)
const atNoonIST = (key: string) => new Date(`${key}T12:00:00+05:30`)
const addDays = (key: string, amount: number) => {
  const date = atNoonIST(key)
  date.setUTCDate(date.getUTCDate() + amount)
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}
const startOfWeek = (key: string) => {
  const day = new Date(`${key}T12:00:00Z`).getUTCDay()
  return addDays(key, -((day + 6) % 7))
}
const dayName = (key: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: IST }).format(atNoonIST(key))
const dayNumber = (key: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone: IST }).format(atNoonIST(key))
const rangeLabel = (from: string, to: string) => {
  const left = atNoonIST(from)
  const right = atNoonIST(to)
  const leftMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: IST }).format(left)
  const rightMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: IST }).format(right)
  const year = new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: IST }).format(right)
  return `${dayNumber(from)} ${leftMonth} – ${dayNumber(to)} ${rightMonth} ${year}`
}
const todayKey = () => dateKey(new Date())
const statusFor = (item: LiveClass, now = Date.now()) => {
  if (item.join_state === 'cancelled') return { label: 'Cancelled', tone: 'danger' as const }
  if (now >= new Date(item.ends_at).getTime()) return { label: 'Completed', tone: 'neutral' as const }
  if (now >= new Date(item.starts_at).getTime()) return { label: 'Live now', tone: 'danger' as const }
  if (item.join_state === 'in_person') return { label: 'Classroom', tone: 'info' as const }
  if (item.join_state === 'no_link') return { label: 'Meeting link pending', tone: 'neutral' as const }
  if (item.join_state === 'ended') return { label: 'Completed', tone: 'neutral' as const }
  if (item.join_state === 'available') return { label: 'Ready to join', tone: 'success' as const }
  if (item.join_state === 'upcoming' && now >= new Date(item.join_opens_at).getTime()) return { label: 'Ready to join', tone: 'success' as const }
  return { label: 'Scheduled', tone: 'info' as const }
}
const hasJoinAction = (item: LiveClass) => item.mode === 'online' && (item.join_state === 'available' || item.join_state === 'upcoming')
const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const icsTime = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

function downloadCalendarEvent(item: LiveClass) {
  const location = item.classroom ? `${item.classroom.name}, ${item.classroom.address}` : ''
  const description = [item.course_title, item.batch, `Instructor: ${item.instructor}`, 'Times shown in Asia/Kolkata (IST).'].join('\n')
  const contents = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coding Hub//LMS Classes//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:class-${item.id}@codinghubs.in`, `DTSTAMP:${icsTime(new Date().toISOString())}`,
    `DTSTART:${icsTime(item.starts_at)}`, `DTEND:${icsTime(item.ends_at)}`, `SUMMARY:${escapeIcs(`${item.course_title}: ${item.title}`)}`,
    `DESCRIPTION:${escapeIcs(description)}`, ...(location ? [`LOCATION:${escapeIcs(location)}`] : []), 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `coding-hub-class-${item.id}.ics`
  link.click()
  URL.revokeObjectURL(url)
}

function JoinButton({ item, compact = false, now }: { item: LiveClass; compact?: boolean; now: number }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const canAttempt = item.mode === 'online' && item.join_state !== 'cancelled' && item.join_state !== 'ended' && item.join_state !== 'no_link' && now >= new Date(item.join_opens_at).getTime() && now < new Date(item.ends_at).getTime()
  async function join() {
    if (!canAttempt || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.get<LiveClass>(`/lms/v1/sessions/${item.id}/join/`)
      if (data.join_url && /^https:\/\//i.test(data.join_url)) window.location.assign(data.join_url)
      else setMessage(data.join_state === 'upcoming' ? `Joining opens at ${time(data.join_opens_at)} IST.` : 'This meeting is unavailable.')
    } catch { setMessage('Class access could not be verified. Refresh the timetable and try again.') }
    finally { setBusy(false) }
  }
  const waiting = item.join_state === 'upcoming' && now < new Date(item.join_opens_at).getTime()
  const disabled = busy || !canAttempt
  return <span className="lp-class-join-wrap">
    <button type="button" className={`lp-button${compact ? ' lp-secondary' : ''}`} disabled={disabled} onClick={() => void join()}>
      {busy ? 'Checking access…' : item.join_state === 'available' ? 'Join class' : 'Join class'}
    </button>
    {message && <span role="status" className="lp-class-join-message">{message}</span>}
    {waiting && <span className="lp-class-join-message">Opens {time(item.join_opens_at)} IST</span>}
  </span>
}

function ClassRow({ item, onDetails, now }: { item: LiveClass; onDetails: (item: LiveClass) => void; now: number }) {
  const state = statusFor(item, now)
  return <article className="lp-class-card lp-class-row">
    <div className="lp-date-block" aria-hidden="true"><small>{dayName(dateKey(new Date(item.starts_at)))}</small><strong>{dayNumber(dateKey(new Date(item.starts_at)))}</strong><small>{new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: IST }).format(new Date(item.starts_at))}</small></div>
    <div className="lp-class-body">
      <div className="lp-class-top"><div><p className="lp-class-course">{item.course_title}</p><h3>{item.title}</h3></div><Badge tone={state.tone}>{state.label}</Badge></div>
      <p className="lp-class-meta">
        <span><PortalIcon name="clock" /><time dateTime={item.starts_at}>{time(item.starts_at)}–{time(item.ends_at)} IST · {Math.max(1, Math.round((new Date(item.ends_at).getTime() - new Date(item.starts_at).getTime()) / 60000))} min</time></span>
        <span><PortalIcon name="layers" />{item.batch}</span><span><PortalIcon name="user" />{item.instructor}</span>
        <span><PortalIcon name={item.mode === 'online' ? 'video' : 'map'} />{item.mode === 'online' ? (item.provider ?? 'Online') : (item.classroom?.name ?? 'Classroom')}</span>
      </p>
      <div className="lp-card-actions">{hasJoinAction(item) && <JoinButton item={item} compact now={now} />}<button type="button" className="lp-button lp-secondary" onClick={() => onDetails(item)}>View details</button></div>
    </div>
  </article>
}

function ClassDetails({ item, close, closeRef, now }: { item: LiveClass; close: () => void; closeRef: RefObject<HTMLButtonElement | null>; now: number }) {
  const panelRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'))
      if (!focusable.length) { event.preventDefault(); panelRef.current.focus(); return }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => { document.removeEventListener('keydown', keydown); document.body.style.overflow = oldOverflow; previous?.focus() }
  }, [close, closeRef])
  const state = statusFor(item, now)
  return <div className="lp-class-drawer-layer">
    <button type="button" className="lp-class-drawer-backdrop" aria-label="Close class details" onClick={close} />
    <aside ref={panelRef} className="lp-class-drawer" role="dialog" aria-modal="true" aria-labelledby="lp-class-detail-title" tabIndex={-1}>
      <div className="lp-class-drawer-head"><div><p className="lp-eyebrow">CLASS DETAILS</p><h2 id="lp-class-detail-title">{item.title}</h2></div><button ref={closeRef} type="button" className="lp-class-drawer-close" aria-label="Close details" onClick={close}>×</button></div>
      <Badge tone={state.tone}>{state.label}</Badge>
      <dl className="lp-class-detail-grid">
        <div><dt>Course</dt><dd>{item.course_title}</dd></div><div><dt>Batch</dt><dd>{item.batch}</dd></div>
        <div><dt>Instructor</dt><dd>{item.instructor}</dd></div><div><dt>Date</dt><dd>{fullDate.format(new Date(item.starts_at))}</dd></div>
        <div><dt>Time</dt><dd>{time(item.starts_at)}–{time(item.ends_at)} IST</dd></div>
        <div><dt>Duration</dt><dd>{Math.max(1, Math.round((new Date(item.ends_at).getTime() - new Date(item.starts_at).getTime()) / 60000))} minutes</dd></div>
        <div><dt>Mode</dt><dd>{item.mode === 'online' ? 'Online class' : 'Classroom session'}</dd></div>
        {item.attendance && <div><dt>Attendance</dt><dd>{item.attendance.status}</dd></div>}
        {item.classroom && <div className="lp-class-detail-venue"><dt>Venue</dt><dd>{item.classroom.name}<br />{item.classroom.address}</dd></div>}
      </dl>
      {item.join_state === 'upcoming' && item.mode === 'online' && <p className="lp-class-notice">Joining opens at {time(item.join_opens_at)} IST, 15 minutes before class.</p>}
      <div className="lp-class-drawer-actions">{hasJoinAction(item) && <JoinButton item={item} now={now} />}
        {item.classroom && <a className="lp-button lp-secondary" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.classroom.name} ${item.classroom.address}`)}`} target="_blank" rel="noreferrer">View venue ↗</a>}
        {item.join_state !== 'cancelled' && <button type="button" className="lp-button lp-secondary" onClick={() => downloadCalendarEvent(item)}>Add to calendar</button>}
      </div>
      {item.join_state === 'cancelled' && <p className="lp-class-notice lp-class-notice-cancelled">This class has been cancelled. Check class notices for schedule updates.</p>}
      {(item.join_state === 'ended' || item.join_state === 'cancelled') && <p className="lp-muted">A recording or class resources will appear here when they are available.</p>}
    </aside>
  </div>
}

function Pager({ data, page, setPage }: { data: Page<unknown>; page: number; setPage: (page: number) => void }) {
  if (!data.previous && !data.next) return null
  return <nav className="lp-pager" aria-label="Class pages"><button type="button" className="lp-button lp-secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page}</span><button type="button" className="lp-button lp-secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button></nav>
}

export function LiveClasses() {
  const [searchParams] = useSearchParams()
  const today = todayKey()
  const requestedDate = searchParams.get('date') || ''
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : today
  const requestedSession = Number(searchParams.get('session')) || 0
  const [scope, setScope] = useState<Scope>('upcoming')
  const [week, setWeek] = useState(() => startOfWeek(initialDate))
  const [selectedDay, setSelectedDay] = useState<string | null>(initialDate)
  const [courseFilter, setCourseFilter] = useState('all')
  const [batchFilter, setBatchFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState<'all' | 'online' | 'offline'>('all')
  const [classPage, setClassPage] = useState(1)
  const [inboxPage, setInboxPage] = useState(1)
  const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const refreshRef = useRef<() => void>(() => {})
  const endOfWeek = addDays(week, 6)
  const weeklyPath = `/lms/v1/classes/?scope=${scope}&from=${week}&to=${endOfWeek}&page_size=100&page=${classPage}`
  const classes = usePortalData<Page<LiveClass>>(weeklyPath)
  const nextClass = usePortalData<Page<LiveClass>>('/lms/v1/classes/?scope=upcoming&next=1&page_size=1')
  const batches = usePortalData<Page<BatchOption>>('/lms/v1/batches/?page_size=100')
  const inbox = usePortalData<Inbox>(`/lms/v1/notifications/?page=${inboxPage}`)
  const preferences = usePortalData<Preferences>('/lms/v1/notifications/settings/')
  const retryClasses = classes.retry
  const retryNextClass = nextClass.retry
  const retryInbox = inbox.retry
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [marking, setMarking] = useState<number>()
  const [clockNow, setClockNow] = useState(0)
  const openedNotificationSession = useRef(0)
  const didAutoSelectUpcoming = useRef(false)

  useEffect(() => { refreshRef.current = () => { retryClasses(); retryNextClass(); retryInbox() } }, [retryClasses, retryNextClass, retryInbox])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') refreshRef.current() }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [])
  useEffect(() => { const timer = window.setInterval(() => setClockNow(Date.now()), 15000); return () => window.clearInterval(timer) }, [])

  const batchRows = (batches.data?.results ?? []).filter(row => row.is_active)
  const courseOptions = useMemo(() => Array.from(new Map(batchRows.map(row => [row.course_slug, { slug: row.course_slug, title: row.course_title }])).values()), [batchRows])
  const visibleBatches = courseFilter === 'all' ? batchRows : batchRows.filter(row => row.course_slug === courseFilter)
  const filterBatches = batchFilter === 'all' ? visibleBatches : visibleBatches.filter(row => String(row.id) === batchFilter)
  const availableModes = new Set(filterBatches.map(row => row.mode))
  const weekRows = classes.data?.results ?? []
  const filteredRows = weekRows.filter(row =>
    (!selectedDay || dateKey(new Date(row.starts_at)) === selectedDay)
    && (courseFilter === 'all' || row.course_slug === courseFilter)
    && (batchFilter === 'all' || String(row.batch_id) === batchFilter)
    && (modeFilter === 'all' || row.mode === modeFilter),
  )
  const pages = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(week, index)), [week])
  const activeDays = new Set(weekRows.map(row => dateKey(new Date(row.starts_at))))
  const nextItem = nextClass.data?.results[0]
  const unread = inbox.data?.unread_count ?? 0

  useEffect(() => {
    if (!classes.data || classes.loading || nextClass.loading || didAutoSelectUpcoming.current) return
    didAutoSelectUpcoming.current = true
    if (requestedDate || scope !== 'upcoming' || selectedDay !== today) return
    if (weekRows.some(row => dateKey(new Date(row.starts_at)) === today)) return
    if (nextItem) {
      const nextDate = dateKey(new Date(nextItem.starts_at))
      if (nextDate < week || nextDate > endOfWeek) {
        setWeek(startOfWeek(nextDate))
        setSelectedDay(nextDate)
        return
      }
    }
    const firstUpcomingDay = weekRows
      .map(row => dateKey(new Date(row.starts_at)))
      .filter(day => day >= today)
      .sort()[0]
    if (firstUpcomingDay) setSelectedDay(firstUpcomingDay)
  }, [classes.data, classes.loading, endOfWeek, nextClass.loading, nextItem, requestedDate, scope, selectedDay, today, week, weekRows])

  function changeScope(value: Scope) { setScope(value); setClassPage(1); setSelectedDay(value === 'upcoming' ? today : null); setWeek(startOfWeek(today)) }
  function moveWeek(amount: number) { const nextWeek = addDays(week, amount * 7); setWeek(nextWeek); setSelectedDay(null); setClassPage(1) }
  function goToday() { setWeek(startOfWeek(today)); setSelectedDay(today); setClassPage(1) }
  function resetFilters() { setCourseFilter('all'); setBatchFilter('all'); setModeFilter('all'); setClassPage(1) }
  const closeDrawer = useCallback(() => setSelectedClass(null), [])
  async function markRead(id: number) {
    setMarking(id); setError('')
    try { await api.post(`/lms/v1/notifications/${id}/read/`); inbox.retry(); notifyNotificationStateChanged() }
    catch { setError('The notification could not be marked read. Try again.') }
    finally { setMarking(undefined) }
  }

  useEffect(() => {
    if (requestedDate && requestedDate !== today && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      setWeek(startOfWeek(requestedDate))
      setSelectedDay(requestedDate)
      setScope(requestedDate < today ? 'past' : 'upcoming')
      setClassPage(1)
    }
  }, [requestedDate, today])

  useEffect(() => {
    if (!requestedSession || requestedSession === openedNotificationSession.current || classes.loading || !classes.data) return
    const item = classes.data.results.find(row => row.id === requestedSession)
    if (!item) return
    openedNotificationSession.current = requestedSession
    setSelectedClass(item)
    const notice = inbox.data?.results.find(row => row.session_id === requestedSession && !row.read_at)
    if (notice) void markRead(notice.id)
  }, [requestedSession, classes.data, classes.loading, inbox.data])
  async function toggleEmail(enabled: boolean) {
    setSaving(true); setError('')
    try { await api.patch('/lms/v1/notifications/settings/', { email_enabled: enabled }); preferences.retry() }
    catch { setError('Email preferences could not be saved. Try again.') }
    finally { setSaving(false) }
  }

  return <div className="lp-page lp-live-classes-page">
    <PageHeader title="Live Classes">Your scheduled classes and batch notices, shown in Indian Standard Time (IST).</PageHeader>

    <section className="lp-next-class" aria-labelledby="lp-next-class-title">
      <div className="lp-next-class-copy"><p className="lp-next-class-kicker"><PortalIcon name="calendar" /> NEXT CLASS</p>
        {nextClass.loading ? <div className="lp-next-skeleton" aria-label="Loading next class"><i /><i /></div>
          : nextClass.error ? <div><h2 id="lp-next-class-title">Next class unavailable</h2><button type="button" className="lp-next-link" onClick={nextClass.retry}>Try again</button></div>
            : nextItem ? <><h2 id="lp-next-class-title">{nextItem.title}</h2><p className="lp-next-course">{nextItem.course_title} <span>·</span> {nextItem.batch}</p>
              <div className="lp-next-meta"><span><PortalIcon name="calendar" />{fullDate.format(new Date(nextItem.starts_at))}</span><span><PortalIcon name="clock" />{time(nextItem.starts_at)}–{time(nextItem.ends_at)} IST</span><span><PortalIcon name="user" />{nextItem.instructor}</span></div></>
              : <><h2 id="lp-next-class-title">No upcoming class scheduled</h2><p className="lp-next-course">Your next eligible batch class will appear here.</p></>}
      </div>
      {nextItem && <div className="lp-next-class-actions"><Badge tone={statusFor(nextItem, clockNow).tone}>{statusFor(nextItem, clockNow).label}</Badge>{hasJoinAction(nextItem) && <JoinButton item={nextItem} now={clockNow} />}
        <button type="button" className="lp-next-details" onClick={() => setSelectedClass(nextItem)}>View class details</button></div>}
    </section>

    <section className="lp-week-calendar" aria-label="Weekly class calendar">
      <div className="lp-week-heading"><div><h2>This week</h2><p>{rangeLabel(week, endOfWeek)}</p></div><div className="lp-week-actions">
        <button type="button" className="lp-button lp-secondary" onClick={() => moveWeek(-1)} aria-label="Previous week">‹</button>
        <button type="button" className="lp-button lp-secondary" onClick={goToday}>Today</button>
        <button type="button" className="lp-button lp-secondary" onClick={() => moveWeek(1)} aria-label="Next week">›</button>
      </div></div>
      <div className="lp-week-days">{pages.map(key => <button key={key} type="button" className={`lp-week-day${key === today ? ' is-today' : ''}${key === selectedDay ? ' is-selected' : ''}`} aria-pressed={key === selectedDay} onClick={() => { setSelectedDay(key); setClassPage(1) }}>
        <span>{dayName(key)}</span><strong>{dayNumber(key)}</strong><i className={activeDays.has(key) ? 'has-classes' : ''} aria-label={activeDays.has(key) ? 'Classes scheduled' : undefined} />
      </button>)}</div>
      <button type="button" className="lp-week-all-dates" aria-pressed={selectedDay === null} onClick={() => { setSelectedDay(null); setClassPage(1) }}>All dates</button>
    </section>

    <div className="lp-live-content-grid">
      <section className="lp-schedule-panel" aria-label="Class schedule">
        <div className="lp-schedule-heading"><div><h2>Class schedule</h2><p>{selectedDay ? fullDate.format(atNoonIST(selectedDay)) : `All classes · ${rangeLabel(week, endOfWeek)}`}</p></div>
          <div className="lp-class-tabs" role="group" aria-label="Class schedule period"><button type="button" aria-pressed={scope === 'upcoming'} onClick={() => changeScope('upcoming')}>Upcoming</button><button type="button" aria-pressed={scope === 'past'} onClick={() => changeScope('past')}>Past classes</button></div>
        </div>
        <div className="lp-class-filters" aria-label="Filter classes">
          {courseOptions.length > 1 && <label>Course<select value={courseFilter} onChange={event => { setCourseFilter(event.target.value); setBatchFilter('all'); setModeFilter('all'); setClassPage(1) }}><option value="all">All courses</option>{courseOptions.map(option => <option key={option.slug} value={option.slug}>{option.title}</option>)}</select></label>}
          {visibleBatches.length > 1 && <label>Batch<select value={batchFilter} onChange={event => { setBatchFilter(event.target.value); setModeFilter('all'); setClassPage(1) }}><option value="all">All batches</option>{visibleBatches.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}
          {availableModes.size > 1 && <label>Mode<select value={modeFilter} onChange={event => { setModeFilter(event.target.value as typeof modeFilter); setClassPage(1) }}><option value="all">All modes</option><option value="online">Online</option><option value="offline">Classroom</option></select></label>}
          {(courseFilter !== 'all' || batchFilter !== 'all' || modeFilter !== 'all') && <button type="button" className="lp-filter-reset" onClick={resetFilters}>Clear filters</button>}
        </div>
        <RequestStatus {...classes} />
        {classes.data && <>
          {filteredRows.length ? <div className="lp-class-list">{filteredRows.map(item => <ClassRow key={item.id} item={item} now={clockNow} onDetails={setSelectedClass} />)}</div>
            : <div className="lp-class-inline-empty"><PortalIcon name="calendar" /><strong>{weekRows.length ? 'No classes match these filters' : scope === 'past' ? 'No past classes in this week' : 'No classes scheduled for this date'}</strong><span>{weekRows.length ? 'Try another date or clear a filter.' : 'Choose another date or week to view your timetable.'}</span></div>}
          <Pager data={classes.data} page={classPage} setPage={setClassPage} />
        </>}
      </section>

      <aside className="lp-class-notices" aria-label="Class notifications">
        <div className="lp-notices-heading"><div><p className="lp-eyebrow">YOUR BATCHES</p><h2>Class notices</h2></div>{unread > 0 && <Badge tone="warning">{unread} unread</Badge>}</div>
        {preferences.data && (preferences.data.email_available || preferences.data.email_enabled) && <label className="lp-class-email-toggle"><input type="checkbox" role="switch" checked={preferences.data.email_enabled} disabled={saving} onChange={event => void toggleEmail(event.target.checked)} /><span aria-hidden="true" />Email notices</label>}
        {error && <p role="alert" className="lp-field-error">{error}</p>}
        <RequestStatus {...preferences} />
        <RequestStatus {...inbox} />
        {inbox.data && (inbox.data.results.length ? <ul className="lp-class-notice-list">{inbox.data.results.map(item => <li key={item.id} className={item.read_at ? '' : 'is-unread'}>
          <span className="lp-class-notice-icon"><PortalIcon name="bell" /></span><div><strong>{item.label}</strong><p>{item.title}</p><small>{time(item.starts_at)} IST · Notice sent {shortDate.format(new Date(item.created_at))}, {time(item.created_at)} IST</small>
            {!item.read_at && <button type="button" onClick={() => void markRead(item.id)} disabled={marking !== undefined}>{marking === item.id ? 'Saving…' : 'Mark as read'}</button>}</div>
        </li>)}</ul> : <p className="lp-notices-empty">No new class notifications.</p>)}
        {inbox.data && <Pager data={inbox.data} page={inboxPage} setPage={setInboxPage} />}
      </aside>
    </div>
    {selectedClass && <ClassDetails item={selectedClass} close={closeDrawer} closeRef={closeRef} now={clockNow} />}
  </div>
}
