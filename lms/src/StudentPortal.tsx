import { lazy, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { useAuth } from '../../frontend/src/lib/auth-context'
import type { User } from '../../frontend/src/lib/types'
import { Learning } from '../../frontend/src/learning/Learning'
import { siteRoutes } from '../../frontend/src/App'
import { PortalEmbedContext, portalLinkClick } from '../../frontend/src/lib/portal-embed'
import { LiveClasses, type Inbox } from './LiveClasses'
import { NotificationsPage } from './Notifications'
import { NOTIFICATION_STATE_CHANGED, notifyNotificationStateChanged } from './notification-events'
import { MyLearningNotebook, SavedVideoBookmarks } from './Notebook'
import { plural, type Dashboard } from './Dashboard'
import { categoryIcon, DashboardHome } from './DashboardHome'
import { enrollmentProgress } from './course-progress'
import { BrandMark, CourseArtwork, courseImage, LearnerAvatar, learnerName, PortalIcon, type IconName } from './portal-visuals'
import { Payments } from './Payments'
import { ProfileDetails } from './ProfileDetails'
import { VideoSeries } from './VideoSeries'
import { courseReadingLink, courseStudyLink, enrollmentStudyLink } from './course-links'
import { StudentDiscussions } from './DoubtDiscussion'
import { StudentAnalyticsPage } from './LearningAnalytics'
import { RequestStatus, usePortalData } from './portal-data'
import './portal.css'
import './dashboard-home.css'
import './portal-pages.css'
import './analytics.css'

const InstituteCertificates = lazy(() => import('../../frontend/src/pages/Certificates').then(m => ({ default: m.Certificates })))

export interface Enrollment {
  enrollment_id: number
  course_title: string
  cover_url?: string | null
  cover_small_url?: string | null
  course_slug?: string
  learning_course_slug: string | null
  category?: string
  effort_hours?: number | null
  last_activity_at?: string | null
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
  video_series: {
    published_videos: number
    completed_videos: number
    watched_videos?: number
    watched_seconds?: number
    total_duration_seconds?: number
  } | null
}

export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
export interface CatalogCourse {
  slug: string
  title: string
  summary: string
  cover_url?: string | null
  cover_small_url?: string | null
  category: string
  level: string
  skills: string[]
  effort_hours?: number
  published_count: number
  video_count: number
  requires_enrollment: boolean
  can_study?: boolean
  first_lesson_slug?: string | null
  commerce_course_slug: string | null
}

interface Certificate {
  certificate_id: string
  course_slug: string
  course_name: string
  completed_at: string
}

interface InstituteRecords {
  applications: { id: number; course_name: string; status: string; staff_note: string }[]
  certificates: { code: string; course_name: string; issued_on: string; status: 'valid' | 'revoked' }[]
}

type CourseStatus = 'not-started' | 'in-progress' | 'completed' | 'unavailable'

function courseStatus(entry: Enrollment): CourseStatus {
  if (entry.availability !== 'ready') return 'unavailable'
  const { done, total, started } = enrollmentProgress(entry)
  return !started ? 'not-started' : total && done >= total ? 'completed' : 'in-progress'
}

function watchedLabel(seconds: number) {
  if (seconds < 60) return `${seconds}s watched`
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return remainder ? `${minutes}m ${remainder}s watched` : `${minutes}m watched`
}

const STATUS_LABEL: Record<CourseStatus, string> = {
  'not-started': 'Not started', 'in-progress': 'In progress', completed: 'Completed', unavailable: 'Not available yet',
}

export function formatActivityDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short',
  }).format(date)
}

function MyCourseCard({ entry }: { entry: Enrollment }) {
  const destination = enrollmentStudyLink(entry)
  const status = courseStatus(entry)
  const { done, total, percent, started } = enrollmentProgress(entry)
  const videos = !!entry.video_series?.published_videos
  return <article className="lp-my-course">
    {destination ? <Link className="lp-my-course-art-link" to={destination} aria-label={`Open ${entry.course_title}`}><CourseArtwork icon={videos ? 'video' : 'book'} eyebrow={videos ? 'Video series' : 'Course library'} badge={STATUS_LABEL[status]} image={entry.cover_url || courseImage(entry.learning_course_slug || entry.course_slug, entry.course_title, entry.category)} /></Link>
      : <CourseArtwork icon={videos ? 'video' : 'book'} eyebrow={videos ? 'Video series' : 'Course library'} badge={STATUS_LABEL[status]} image={entry.cover_url || courseImage(entry.learning_course_slug || entry.course_slug, entry.course_title, entry.category)} />}
    <div className="lp-my-course-body">
      <div className="lp-my-course-meta"><span className={`lp-status lp-status-${status}`}>{STATUS_LABEL[status]}</span>{entry.category && <span className="lp-course-category">{entry.category}</span>}</div>
      <h2>{destination ? <Link to={destination}>{entry.course_title}</Link> : entry.course_title}</h2>
      {entry.availability === 'ready' ? <>
        <p className="lp-course-facts">
          {entry.effort_hours ? <span>About {entry.effort_hours} hours</span> : null}
          <span>{done} of {plural(total, videos ? 'item' : 'lesson')} complete</span>
          {videos && (entry.video_series?.watched_seconds ?? 0) > 0 && <span>{watchedLabel(entry.video_series!.watched_seconds!)} · {entry.video_series!.watched_videos ?? 0} {plural(entry.video_series!.watched_videos ?? 0, 'video')} started</span>}
        </p>
        <div className="lp-course-progress"><span>{percent}% complete</span><progress value={percent} max={100} aria-label={`${entry.course_title}: ${percent}% complete`} /></div>
        {entry.last_activity_at && <p className="lp-course-last-activity">Last activity · {formatActivityDate(entry.last_activity_at)}</p>}
      </> : <p className="lp-muted">{entry.availability === 'access_unavailable' ? 'Your access to this course is not active.' : 'Course materials are being prepared.'}</p>}
    </div>
    {destination && <Link className={`lp-button${status === 'completed' ? ' lp-secondary' : ''}`} to={destination}>
      {status === 'completed' ? 'Review' : started ? 'Continue' : 'Start'}</Link>}
  </article>
}

export function MyLearning() {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<CourseStatus | ''>('')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const courses = usePortalData<Page<Enrollment>>(`/lms/v1/my-learning/?page=${page}`)
  const rows = (courses.data?.results ?? []).filter(entry => (!status || courseStatus(entry) === status)
    && `${entry.course_title} ${entry.category}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="lp-page lp-my-learning-page">
    <div className="lp-heading lp-my-learning-heading">
      <div><p className="lp-eyebrow">YOUR LEARNING SPACE</p><h1>My courses</h1><p className="lp-muted">Everything you are enrolled in, with your progress.</p></div>
      <Link to="/lms/catalog" className="lp-button lp-secondary"><PortalIcon name="compass" /> Explore courses</Link>
    </div>
    <RequestStatus {...courses} />
    {courses.data && (courses.data.count ? <>
      <div className="lp-my-learning-summary"><span><PortalIcon name="book" /> <strong>{courses.data.count}</strong> enrolled {courses.data.count === 1 ? 'course' : 'courses'}</span><span>Pick up where you left off, or explore a new learning path.</span></div>
      <div className="lp-toolbar">
        <label className="lp-search-field"><PortalIcon name="search" /><span className="sr-only">Search my courses</span>
          <input type="search" placeholder="Search my courses" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label><span className="sr-only">Filter by status</span>
          <select value={status} onChange={event => setStatus(event.target.value as CourseStatus | '')}>
            <option value="">All courses</option>
            <option value="in-progress">In progress</option>
            <option value="not-started">Not started</option>
            <option value="completed">Completed</option>
          </select></label>
        <div className="lp-view-toggle" role="group" aria-label="Layout">
          <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} title="Grid"><PortalIcon name="grid" /><span className="sr-only">Grid view</span></button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} title="List"><PortalIcon name="list" /><span className="sr-only">List view</span></button>
        </div>
      </div>
      <div className="lp-my-course-section-heading"><div><h2>Your learning paths</h2><p className="lp-muted">Progress updates as you complete lessons and videos.</p></div><span>{rows.length} shown</span></div>
      {rows.length ? <div className={view === 'grid' ? 'lp-my-grid' : 'lp-my-list'}>{rows.map(entry => <MyCourseCard key={entry.enrollment_id} entry={entry} />)}</div>
        : <p className="lp-empty-line">No courses match these filters.</p>}
      {(courses.data.previous || courses.data.next) && <nav className="lp-actions" aria-label="Course pages">
        <button className="lp-button lp-secondary" disabled={!courses.data.previous} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button className="lp-button lp-secondary" disabled={!courses.data.next} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </> : <section className="lp-empty">
      <span className="lp-empty-icon"><PortalIcon name="book" /></span>
      <h2>No courses yet</h2>
      <p className="lp-muted">Start a free course or enroll in a program, and it will appear here with your progress.</p>
      <Link className="lp-button" to="/lms/catalog">Explore courses</Link>
    </section>)}
  </div>
}

function CourseCatalog() {
  const catalog = usePortalData<CatalogCourse[]>('/learning/courses/?student=1')
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const [category, setCategory] = useState('')
  const [level, setLevel] = useState('')
  const courses = catalog.data ?? []
  const query = search.trim().toLowerCase()
  const results = courses.filter(course => (!category || course.category === category) && (!level || course.level === level)
    && [course.title, course.summary, course.category, ...course.skills].some(value => value.toLowerCase().includes(query)))
  return <div className="lp-page">
    <div className="lp-heading"><div><h1>Explore courses</h1><p className="lp-muted">AI, programming and full stack paths from Coding Hubs.</p></div>
      <Link className="lp-text-button" to="/lms/courses/">Programs and pricing <PortalIcon name="arrow" /></Link></div>
    <RequestStatus {...catalog} />
    {catalog.data && <>
      <div className="lp-filters">
        <label>Search courses<input type="search" value={search} onChange={event => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} /></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {[...new Set(courses.map(course => course.category))].sort().map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Level<select value={level} onChange={event => setLevel(event.target.value)}>
          <option value="">All levels</option>
          {[...new Set(courses.map(course => course.level))].sort().map(value => <option key={value}>{value}</option>)}
        </select></label>
      </div>
      <p role="status" className="lp-muted">{results.length ? `${results.length} ${results.length === 1 ? 'course' : 'courses'}` : 'No courses match.'}</p>
      <div className="lp-catalog-grid">{results.map(course => {
        const study = courseStudyLink(course)
        const enroll = !study && course.commerce_course_slug ? `/enroll/${course.commerce_course_slug}` : null
        const destination = study || enroll
        return <article className="lp-catalog-card" key={course.slug}>
          <CourseArtwork icon={categoryIcon(course.category)} eyebrow={course.category} badge={course.level} image={course.cover_url || courseImage(course.slug, course.title, course.category)} />
          <p className="lp-course-meta">{course.category} · {course.level}{course.effort_hours ? ` · ${course.effort_hours} h` : ''}</p>
          <h2>{destination ? <Link to={destination}>{course.title}</Link> : course.title}</h2>
          <p className="lp-muted">{course.summary}</p>
          {(course.video_count > 0 || course.published_count > 0) && <p className="lp-course-facts">
            {course.video_count > 0 && <span><PortalIcon name="video" /> {plural(course.video_count, 'video')}</span>}
            {course.published_count > 0 && <span><PortalIcon name="book" /> {plural(course.published_count, 'lesson')}</span>}</p>}
          <div className="lp-actions">
            {study && <Link to={study} className="lp-button">{course.video_count ? 'Open playlist' : course.published_count ? 'Open lessons' : 'Course overview'}</Link>}
            {study && course.video_count > 0 && course.published_count > 0 &&
              <Link to={courseReadingLink(course)} className="lp-button lp-secondary">Read lessons</Link>}
            {enroll && <Link to={enroll} className="lp-button">Enrollment options</Link>}
            {!destination && <p>Enrollment is currently unavailable.</p>}
          </div>
        </article>
      })}</div>
    </>}
  </div>
}

function Certificates() {
  const issued = usePortalData<Certificate[]>('/courses/certificates/')
  const institute = usePortalData<InstituteRecords>('/certificates/mine/')
  const [downloading, setDownloading] = useState('')
  const [error, setError] = useState('')

  async function download(code: string) {
    setDownloading(code)
    setError('')
    try {
      const { data } = await api.post<{ url: string }>(`/certificates/${encodeURIComponent(code)}/link/`)
      window.location.assign(data.url)
    } catch {
      setError('The certificate could not be downloaded. Refresh your records and try again.')
    } finally {
      setDownloading('')
    }
  }

  return <div className="lp-page">
    <h1>Certificates</h1>
    <div className="lp-actions">
      <Link to="/lms/certificates/apply#apply">Apply for a certificate</Link>
      <Link to="/lms/certificates/verify/">Verify a certificate</Link>
    </div>
    <h2>Institute certificates</h2>
    <RequestStatus {...institute} />
    {error && <p role="alert">{error}</p>}
    {institute.data && <>
      {institute.data.certificates.length === 0 && <p>No institute certificates issued yet.</p>}
      <div className="lp-grid">{institute.data.certificates.map(record => <article className="lp-panel" key={record.code}>
        <h3>{record.course_name}</h3>
        <p>Certificate ID {record.code}</p>
        <p>Issued on <time dateTime={record.issued_on}>{record.issued_on}</time></p>
        {record.status === 'valid' ? <button className="lp-button lp-secondary" disabled={!!downloading}
          onClick={() => void download(record.code)}>{downloading === record.code ? 'Preparing PDF…' : 'Download PDF'}</button> : <p>Revoked</p>}
        <Link to={`/lms/certificates/verify/?id=${encodeURIComponent(record.code)}`}>Check verification status</Link>
      </article>)}</div>
      <h2>Applications</h2>
      {institute.data.applications.length === 0 && <p>No applications yet.</p>}
      <div className="lp-grid">{institute.data.applications.map(record => <article className="lp-panel" key={record.id}>
        <h3>{record.course_name}</h3>
        <p>{record.status === 'pending' ? 'Awaiting review' : record.status === 'approved' ? 'Approved' : 'Rejected'}</p>
        {record.staff_note && <p>{record.staff_note}</p>}
      </article>)}</div>
    </>}
    <h2>Online roadmap certificates</h2>
    <RequestStatus {...issued} />
    {issued.data && (issued.data.length ? <div className="lp-grid">{issued.data.map(record =>
      <article className="lp-panel" key={record.certificate_id}>
        <h2>{record.course_name}</h2>
        <p>Completed {new Date(record.completed_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
        <p>Certificate ID {record.certificate_id}</p>
        <Link className="lp-button lp-secondary" to={`/lms/certificates/${record.course_slug}`}>View certificate</Link>
      </article>
    )}</div> : <section className="lp-panel"><h2>No issued certificates yet</h2><p>Certificates will appear here once issued.</p></section>)}
  </div>
}

function Profile({ user }: { user: User }) {
  const { updateUser } = useAuth()
  const [first, setFirst] = useState(user.first_name)
  const [last, setLast] = useState(user.last_name)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.patch<{ user: User }>('/auth/profile/', { first_name: first, last_name: last })
      setFirst(data.user.first_name)
      setLast(data.user.last_name)
      updateUser(data.user)
      setFailed(false)
      setMessage('Profile saved.')
    } catch {
      setFailed(true)
      setMessage('Profile could not be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="lp-page">
    <h1>Profile</h1>
    <section className="lp-panel lp-profile">
      <dl><dt>Username</dt><dd>{user.username}</dd><dt>Email</dt><dd>{user.email || 'Not provided'}</dd>
        <dt>Phone</dt><dd>{user.phone || 'Not provided'}</dd></dl>
      <form onSubmit={save}>
        <label>First name<input autoComplete="given-name" maxLength={150} value={first} onChange={event => setFirst(event.target.value)} /></label>
        <label>Last name<input autoComplete="family-name" maxLength={150} value={last} onChange={event => setLast(event.target.value)} /></label>
        {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
        <button className="lp-button" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
      <Link to="/lms/forgot-password">Reset password</Link>
    </section>
    <ProfileDetails />
  </div>
}

function ProfileScreen() {
  const profile = usePortalData<{ user: User }>('/auth/profile/')
  if (profile.data) return <Profile user={profile.data.user} />
  return <div className="lp-page"><h1>Profile</h1><RequestStatus {...profile} /></div>
}

interface NavItem { label: string; to: string; icon: IconName }

// Only modules that exist. Site pages open inside the portal at /lms/<path>.
const navigation: { heading: string; items: NavItem[] }[] = [
  { heading: 'Learn', items: [
    { label: 'Dashboard', to: '/lms/', icon: 'home' },
    { label: 'My courses', to: '/lms/my-learning', icon: 'book' },
    { label: 'My Notebook', to: '/lms/notebook', icon: 'book' },
    { label: 'Explore courses', to: '/lms/catalog', icon: 'compass' },
    { label: 'Live classes', to: '/lms/classes', icon: 'calendar' },
    { label: 'Doubts & discussion', to: '/lms/discussions', icon: 'book' },
  ] },
  { heading: 'Career', items: [
    { label: 'Certificates', to: '/lms/certificates', icon: 'award' },
    { label: 'Interview prep', to: '/lms/interview/', icon: 'target' },
    { label: 'Jobs & internships', to: '/lms/latest-jobs/', icon: 'jobs' },
    { label: 'Projects', to: '/lms/projects/', icon: 'code' },
  ] },
  { heading: 'More', items: [
    // The discussion forum arrives later; until then this opens the newsletter, so it is named for what it opens.
    { label: 'Newsletter', to: '/lms/newsletter/', icon: 'newspaper' },
    { label: 'Payments', to: '/lms/payments', icon: 'card' },
  ] },
]

type LearningNotice = { id: number; kind: string; title: string; lesson: string; doubt_id: string; announcement_id?: number | null; created_at: string; read_at: string | null }
type LearningInbox = Page<LearningNotice> & { unread_count?: number }

function NotificationMenu({ unread, revision }: { unread: number; revision: number }) {
  const [open, setOpen] = useState(false)
  const classNotices = usePortalData<Inbox>(`/lms/v1/notifications/?_refresh=${revision}`)
  const learningNotices = usePortalData<LearningInbox>(`/learning/doubt-notifications/?_refresh=${revision}`)
  const visibleUnread = classNotices.data && learningNotices.data
    ? classNotices.data.unread_count + (learningNotices.data.unread_count ?? 0) : unread
  return <details className="lp-account lp-notice-menu" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="lp-notifications" aria-label={visibleUnread ? `Notifications, ${visibleUnread} unread` : 'Notifications'}>
      <PortalIcon name="bell" />{visibleUnread > 0 && <i aria-hidden="true" />}
    </summary>
    {open && <NotificationList classNotices={classNotices.data} learningNotices={learningNotices.data} />}
  </details>
}

function NotificationList({ classNotices, learningNotices }: { classNotices?: Inbox; learningNotices?: LearningInbox }) {
  const { user } = useAuth()
  const combined = [
    ...(classNotices?.results ?? []).map(notice => ({ key: `class-${notice.id}`, id: notice.id, title: notice.title, at: notice.created_at, read: !!notice.read_at, to: `/lms/classes?session=${notice.session_id}&date=${encodeURIComponent(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(notice.starts_at)))}` })),
    ...(learningNotices?.results ?? []).map(notice => ({ key: `learning-${notice.id}`, title: notice.title, at: notice.created_at, read: !!notice.read_at, to: notice.announcement_id ? `/lms/discussions?tab=announcements&announcement=${notice.announcement_id}` : `${user?.can_review_doubts ? '/admin-panel/doubt-discussions' : '/lms/discussions'}?tab=discussions&doubt=${encodeURIComponent(notice.doubt_id)}`, id: notice.id })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 5)
  return <div className="lp-account-menu lp-notice-list">
    <strong>Notifications</strong>
    {(!classNotices || !learningNotices) && <p role="status">Loading notifications…</p>}
    {classNotices && learningNotices && !combined.length && <p>No notifications yet.</p>}
    {combined.length ? combined.map(notice => <Link key={notice.key} to={notice.to} onClick={() => {
      const path = notice.key.startsWith('class-')
        ? `/lms/v1/notifications/${notice.id}/read/`
        : `/learning/doubt-notifications/${notice.id}/read/`
      void api.post(path).then(notifyNotificationStateChanged).catch(() => {})
    }}>{notice.title}{!notice.read && <small>Unread</small>}</Link>) : null}
    <Link to="/lms/notifications">View all notifications</Link>
  </div>
}

export function StudentPortal() {
  const { user, logout } = useAuth()
  const dashboard = usePortalData<Dashboard>('/lms/v1/dashboard/')
  const navigate = useNavigate()
  const location = useLocation()
  const previousPath = useRef(location.pathname)
  useEffect(() => {
    const isDashboard = location.pathname.replace(/\/+$/, '') === '/lms'
    const wasDashboard = previousPath.current.replace(/\/+$/, '') === '/lms'
    if (isDashboard && !wasDashboard) dashboard.retry()
    previousPath.current = location.pathname
  }, [dashboard.retry, location.pathname])
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [notificationRevision, setNotificationRevision] = useState(0)
  const unread = dashboard.data?.unread_notifications ?? 0
  useEffect(() => {
    const refresh = () => setNotificationRevision(value => value + 1)
    window.addEventListener(NOTIFICATION_STATE_CHANGED, refresh)
    return () => window.removeEventListener(NOTIFICATION_STATE_CHANGED, refresh)
  }, [])
  if (!user) return null

  function findCourses(event: FormEvent) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/lms/catalog?q=${encodeURIComponent(query)}` : '/lms/catalog')
  }

  return <div className={`lp-shell lp-workspace${collapsed ? ' lp-collapsed' : ''}`} key={user.id}
    onClickCapture={event => portalLinkClick(event, navigate)}>
    <a className="lp-skip" href="#lp-main">Skip to content</a>
    <aside className="lp-sidebar" onKeyDown={event => { if (event.key === 'Escape') setDrawer(false) }}>
      <Link to="/lms/" className="lp-sidebar-brand" aria-label="Coding Hubs School of AI dashboard">
        <BrandMark />
      </Link>
      <button type="button" className="lp-mobile-toggle" aria-label={drawer ? 'Close menu' : 'Open menu'}
        aria-expanded={drawer} aria-controls="lp-sidebar-nav" onClick={() => setDrawer(!drawer)}><PortalIcon name="menu" /></button>
      <nav id="lp-sidebar-nav" aria-label="Student portal" className={drawer ? 'lp-drawer-open' : undefined}>
        {navigation.map(group => <div className="lp-nav-group" key={group.heading}>
          <p className="lp-nav-heading">{group.heading}</p>
          {group.items.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/lms/'}
            title={collapsed ? item.label : undefined} onClick={() => setDrawer(false)}>
            <PortalIcon name={item.icon} /><span>{item.label}</span>
          </NavLink>)}
        </div>)}
        <div className="lp-nav-group lp-nav-bottom">
          <NavLink to="/lms/profile" title={collapsed ? 'Profile' : undefined} onClick={() => setDrawer(false)}>
            <PortalIcon name="user" /><span>Profile & settings</span></NavLink>
        </div>
      </nav>
    </aside>

    <header className="lp-topbar">
      <form role="search" className="lp-top-search" onSubmit={findCourses}>
        <button aria-label="Search courses"><PortalIcon name="search" /></button>
        <input aria-label="Search courses" type="search" placeholder="Search courses" value={search} onChange={event => setSearch(event.target.value)} />
      </form>
      <button type="button" className="lp-desktop-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed} aria-controls="lp-sidebar-nav" onClick={() => setCollapsed(!collapsed)}><PortalIcon name="menu" /></button>
      <div className="lp-top-actions">
        <NotificationMenu key={`notices-${location.key}`} unread={unread} revision={notificationRevision} />
        <details className="lp-account" key={`account-${location.key}`}>
          <summary><LearnerAvatar user={user} /><span><strong>{learnerName(user)}</strong><small>Learner</small></span></summary>
          <div className="lp-account-menu">
            <NavLink to="/lms/profile"><PortalIcon name="user" /> Profile & settings</NavLink>
            <NavLink to="/lms/certificates"><PortalIcon name="award" /> Certificates</NavLink>
            <NavLink to="/lms/payments"><PortalIcon name="card" /> Payments</NavLink>
            <button type="button" onClick={logout}><PortalIcon name="logout" /> Sign out</button>
          </div>
        </details>
      </div>
    </header>
    <div id="lp-main" tabIndex={-1}>
      <PortalEmbedContext.Provider value={true}>
      <Routes>
        <Route index element={<DashboardHome user={user} dashboard={dashboard} />} />
        <Route path="my-learning" element={<main><MyLearning /></main>} />
        <Route path="analytics" element={<StudentAnalyticsPage />} />
        <Route path="notebook" element={<MyLearningNotebook />} />
        <Route path="bookmarks" element={<SavedVideoBookmarks />} />
        <Route path="catalog" element={<main><CourseCatalog /></main>} />
        <Route path="classes" element={<main><LiveClasses /></main>} />
        <Route path="notifications" element={<main><NotificationsPage /></main>} />
        <Route path="discussions" element={<StudentDiscussions />} />
        <Route path="payments" element={<main><Payments /></main>} />
        <Route path="certificates" element={<main><Certificates /></main>} />
        <Route path="profile" element={<main><ProfileScreen /></main>} />
        <Route path="learn/:course/:slug?" element={<Learning portal />} />
        <Route path="videos/:course" element={<main><VideoSeries /></main>} />
        <Route path="certificates/apply" element={<InstituteCertificates />} />
        <Route path="*" element={<main className="lp-page"><h1>Page unavailable</h1><Link to="/lms/">Back to dashboard</Link></main>} />
        {/* Site pages (courses, projects, interview prep, jobs…) open inside the portal at /lms/<path>. */}
        {siteRoutes(true)}
      </Routes>
      </PortalEmbedContext.Provider>
    </div>
  </div>
}
