import { useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { useAuth } from '../../frontend/src/lib/auth-context'
import type { User } from '../../frontend/src/lib/types'
import { Learning } from '../../frontend/src/learning/Learning'
import { LiveClasses, type Inbox } from './LiveClasses'
import { DashboardSummary, type Dashboard } from './Dashboard'
import { DashboardHome } from './DashboardHome'
import { LearnerAvatar, learnerName, PortalIcon, type IconName } from './portal-visuals'
import { Payments } from './Payments'
import { ProfileDetails } from './ProfileDetails'
import { VideoSeries } from './VideoSeries'
import { courseReadingLink, courseStudyLink, enrollmentStudyLink } from './course-links'
import { RequestStatus, usePortalData } from './portal-data'
import './portal.css'
import './dashboard-home.css'

export interface Enrollment {
  enrollment_id: number
  course_title: string
  course_slug?: string
  learning_course_slug: string | null
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
  video_series: { published_videos: number; completed_videos: number } | null
}

export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
export interface CatalogCourse {
  slug: string
  title: string
  summary: string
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

function LessonCard({ entry }: { entry: Enrollment }) {
  const progress = entry.progress
  const series = entry.video_series
  const destination = enrollmentStudyLink(entry)
  return <article className="lp-panel">
    <h2>{destination ? <Link to={destination}>{entry.course_title}</Link> : entry.course_title}</h2>
    {entry.availability === 'ready' && entry.learning_course_slug && series && <>
      <label htmlFor={`series-${entry.enrollment_id}`}>
        {series.completed_videos} of {series.published_videos} videos watched
      </label>
      <progress id={`series-${entry.enrollment_id}`} max={series.published_videos} value={series.completed_videos} />
      <Link className="lp-button" to={`/lms/videos/${entry.learning_course_slug}`}>
        {series.completed_videos ? 'Continue series' : 'Start series'}
      </Link>
    </>}
    {entry.availability === 'ready' && series && !entry.resume_lesson_slug ? null :
    entry.availability === 'ready' && entry.learning_course_slug && entry.resume_lesson_slug && progress ? <>
      <label htmlFor={`progress-${entry.enrollment_id}`}>
        {progress.completed_lessons} of {progress.published_lessons} published lessons complete
      </label>
      <progress id={`progress-${entry.enrollment_id}`} max={progress.published_lessons} value={progress.completed_lessons} />
      <Link className="lp-button" to={`/lms/learn/${entry.learning_course_slug}/${entry.resume_lesson_slug}/`}>
        Resume lesson
      </Link>
    </> : <p>{entry.availability === 'access_unavailable' ? 'Enrollment access is unavailable.' : 'Course materials are being prepared.'}</p>}
  </article>
}

function MyLearning({ dashboard }: { dashboard: ReturnType<typeof usePortalData<Dashboard>> }) {
  const [page, setPage] = useState(1)
  const courses = usePortalData<Page<Enrollment>>(`/lms/v1/my-learning/?page=${page}`)
  return <div className="lp-page">
    <div className="lp-heading"><h1>My Learning</h1><Link to="/lms/catalog" className="lp-button lp-secondary">Browse courses</Link></div>
    <h2>Your courses</h2>
    <RequestStatus {...courses} />
    {courses.data && <>
      {courses.data.count ? <div className="lp-grid">
        {courses.data.results.map(entry => <LessonCard key={entry.enrollment_id} entry={entry} />)}
      </div> : <section className="lp-panel"><h2>No enrollments yet</h2>
        <p>Choose a course from the catalog to get started.</p>
      </section>}
      {(courses.data.previous || courses.data.next) && <nav className="lp-actions" aria-label="Enrollment pages">
        <button className="lp-button lp-secondary" disabled={!courses.data.previous} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button className="lp-button lp-secondary" disabled={!courses.data.next} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
    <DashboardSummary dashboard={dashboard} />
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
    <div className="lp-heading"><h1>Course catalog</h1><Link to="/courses/">Browse programs and pricing</Link></div>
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
      <p role="status">{results.length ? `${results.length} ${results.length === 1 ? 'course' : 'courses'}` : 'No courses match.'}</p>
      <div className="lp-grid">{results.map(course => {
        const study = courseStudyLink(course)
        const enroll = !study && course.commerce_course_slug ? `/enroll/${course.commerce_course_slug}` : null
        const destination = study || enroll
        return <article className="lp-panel lp-catalog-card" key={course.slug}>
          <p className="lp-muted">{course.category} {'·'} {course.level}</p>
          <h2>{destination ? <Link to={destination}>{course.title}</Link> : course.title}</h2>
          <p>{course.summary}</p>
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
      <a href="/certificates/#apply">Apply for a certificate</a>
      <a href="/certificates/#verify">Verify a certificate</a>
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
        <Link to={`/certificates/verify/?id=${encodeURIComponent(record.code)}`}>Check verification status</Link>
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
        <Link className="lp-button lp-secondary" to={`/certificates/${record.course_slug}`}>View certificate</Link>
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
      <Link to="/forgot-password">Reset password</Link>
    </section>
    <ProfileDetails />
  </div>
}

function ProfileScreen() {
  const profile = usePortalData<{ user: User }>('/auth/profile/')
  if (profile.data) return <Profile user={profile.data.user} />
  return <div className="lp-page"><h1>Profile</h1><RequestStatus {...profile} /></div>
}

const navigation: { label: string; to: string; icon: IconName }[] = [
  { label: 'Dashboard', to: '/lms/', icon: 'home' },
  { label: 'Courses', to: '/lms/catalog', icon: 'book' },
  { label: 'Projects', to: '/projects/', icon: 'code' },
  { label: 'Interview Prep', to: '/interview/', icon: 'user' },
  { label: 'Jobs & Internships', to: '/latest-jobs/', icon: 'jobs' },
  // The discussion forum arrives in Phase 5; until then this opens the newsletter, so it is named for what it opens.
  { label: 'Newsletter', to: '/newsletter/', icon: 'community' },
]

function NotificationMenu({ unread }: { unread: number }) {
  const [open, setOpen] = useState(false)
  return <details className="lp-account lp-notice-menu" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="lp-notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
      <PortalIcon name="bell" />{unread > 0 && <i aria-hidden="true" />}
    </summary>
    {open && <NotificationList />}
  </details>
}

function NotificationList() {
  const notices = usePortalData<Inbox>('/lms/v1/notifications/')
  return <div className="lp-account-menu lp-notice-list">
    <strong>Notifications</strong>
    <RequestStatus {...notices} />
    {notices.data && (notices.data.results.length ? notices.data.results.slice(0, 3).map(notice =>
      <Link key={notice.id} to="/lms/classes">{notice.title}{!notice.read_at && <small>Unread</small>}</Link>,
    ) : <p>No class notifications yet.</p>)}
    <Link to="/lms/classes">View classes and notifications</Link>
  </div>
}

export function StudentPortal() {
  const { user, logout } = useAuth()
  const dashboard = usePortalData<Dashboard>('/lms/v1/dashboard/')
  const navigate = useNavigate()
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const unread = dashboard.data?.unread_notifications ?? 0
  if (!user) return null

  function findCourses(event: FormEvent) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/lms/catalog?q=${encodeURIComponent(query)}` : '/lms/catalog')
  }

  return <div className={`lp-shell lp-workspace${collapsed ? ' lp-collapsed' : ''}`} key={user.id}>
    <a className="lp-skip" href="#lp-main">Skip to content</a>
    <aside className="lp-sidebar" onKeyDown={event => { if (event.key === 'Escape') setDrawer(false) }}>
      <Link to="/lms/" className="lp-sidebar-brand" aria-label="Coding Hub School of AI dashboard">
        <span className="lp-brand-icon"><PortalIcon name="cap" /></span><span><strong>Coding Hub</strong>School of AI</span>
      </Link>
      <button type="button" className="lp-mobile-toggle" aria-label={drawer ? 'Close menu' : 'Open menu'}
        aria-expanded={drawer} aria-controls="lp-sidebar-nav" onClick={() => setDrawer(!drawer)}><PortalIcon name="menu" /></button>
      <nav id="lp-sidebar-nav" aria-label="Student portal" className={drawer ? 'lp-drawer-open' : undefined}>
        {navigation.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/lms/'}
          aria-label={item.label} title={item.label} onClick={() => setDrawer(false)}>
          <PortalIcon name={item.icon} /><span>{item.label}</span>
        </NavLink>)}
        <NavLink className="lp-ai-nav" to="/lms/learn/ai-engineering/" aria-label="AI Engineering" title="AI Engineering"
          onClick={() => setDrawer(false)}><PortalIcon name="rocket" /><span>AI Engineering</span></NavLink>
      </nav>
      <section className="lp-program" aria-labelledby="lp-program-heading">
        <h2 id="lp-program-heading"><PortalIcon name="trophy" /> Explore Programs</h2>
        <ul><li>Live and recorded classes</li><li>Earn certificates</li><li>Hands-on projects</li><li>Interview preparation</li></ul>
        <Link className="lp-yellow" to="/courses/">View Programs <PortalIcon name="arrow" /></Link>
      </section>
    </aside>

    <header className="lp-topbar">
      <form role="search" className="lp-top-search" onSubmit={findCourses}>
        <button aria-label="Search courses"><PortalIcon name="search" /></button>
        <input aria-label="Search courses" type="search" placeholder="Search for courses..." value={search} onChange={event => setSearch(event.target.value)} />
      </form>
      <button type="button" className="lp-desktop-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed} aria-controls="lp-sidebar-nav" onClick={() => setCollapsed(!collapsed)}><PortalIcon name="menu" /></button>
      <div className="lp-top-actions">
        <NavLink to="/lms/my-learning"><PortalIcon name="layers" /><span>My Learning</span></NavLink>
        <NotificationMenu key={`notices-${location.key}`} unread={unread} />
        <details className="lp-account" key={`account-${location.key}`}>
          <summary><LearnerAvatar user={user} /><span><strong>{learnerName(user)}</strong><small>Learner</small></span></summary>
          <div className="lp-account-menu">
            <NavLink to="/lms/profile">Profile</NavLink>
            <NavLink to="/lms/certificates">Certificates</NavLink>
            <NavLink to="/lms/payments">Payments</NavLink>
            <button type="button" onClick={logout}>Sign out</button>
          </div>
        </details>
      </div>
    </header>
    <div id="lp-main" tabIndex={-1}>
      <Routes>
        <Route index element={<DashboardHome user={user} dashboard={dashboard} />} />
        <Route path="my-learning" element={<main><MyLearning dashboard={dashboard} /></main>} />
        <Route path="catalog" element={<main><CourseCatalog /></main>} />
        <Route path="classes" element={<main><LiveClasses /></main>} />
        <Route path="payments" element={<main><Payments /></main>} />
        <Route path="certificates" element={<main><Certificates /></main>} />
        <Route path="profile" element={<main><ProfileScreen /></main>} />
        <Route path="learn/:course/:slug?" element={<Learning portal />} />
        <Route path="videos/:course" element={<main><VideoSeries /></main>} />
        <Route path="*" element={<main className="lp-page"><h1>Page unavailable</h1><Link to="/lms/">Back to dashboard</Link></main>} />
      </Routes>
    </div>
  </div>
}
