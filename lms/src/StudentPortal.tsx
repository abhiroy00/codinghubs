import { lazy, useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { useAuth } from '../../frontend/src/lib/auth-context'
import type { User } from '../../frontend/src/lib/types'
import { Learning } from '../../frontend/src/learning/Learning'
import { siteRoutes } from '../../frontend/src/App'
import { PortalEmbedContext, portalLinkClick } from '../../frontend/src/lib/portal-embed'
import { LiveClasses, type Inbox } from './LiveClasses'
import { DashboardSummary, type Dashboard } from './Dashboard'
import { DashboardHome } from './DashboardHome'
import { Badge, EmptyState, LearnerAvatar, learnerName, PageHeader, PortalIcon, StatChips, type IconName } from './portal-visuals'
import { Payments } from './Payments'
import { ProfileDetails } from './ProfileDetails'
import { VideoSeries } from './VideoSeries'
import { courseReadingLink, courseStudyLink, enrollmentStudyLink } from './course-links'
import { RequestStatus, usePortalData } from './portal-data'
import './portal.css'
import './dashboard-home.css'
import './portal-pages.css'

const InstituteCertificates = lazy(() => import('../../frontend/src/pages/Certificates').then(m => ({ default: m.Certificates })))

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

function courseProgress(entry: Enrollment) {
  const total = (entry.progress?.published_lessons ?? 0) + (entry.video_series?.published_videos ?? 0)
  const done = (entry.progress?.completed_lessons ?? 0) + (entry.video_series?.completed_videos ?? 0)
  return { total, done, percent: total ? Math.round(done / total * 100) : 0 }
}

function LessonCard({ entry, index }: { entry: Enrollment; index: number }) {
  const progress = entry.progress
  const series = entry.video_series
  const destination = enrollmentStudyLink(entry)
  const { total, done, percent } = courseProgress(entry)
  const ready = entry.availability === 'ready'
  const status = !ready ? <Badge tone={entry.availability === 'access_unavailable' ? 'danger' : 'warning'}>
      {entry.availability === 'access_unavailable' ? 'Access unavailable' : 'Materials coming soon'}</Badge>
    : total && done >= total ? <Badge tone="success">Completed</Badge>
    : done ? <Badge tone="info">In progress</Badge> : <Badge>Not started</Badge>
  return <article className={`lp-course-card lp-tone-${index % 4}`}>
    <div className="lp-course-top">
      <span className="lp-course-icon"><PortalIcon name={series?.published_videos ? 'video' : 'book'} /></span>
      {status}
    </div>
    <h2>{destination ? <Link to={destination}>{entry.course_title}</Link> : entry.course_title}</h2>
    <p className="lp-course-meta">
      {series?.published_videos ? <span><PortalIcon name="play" />{series.completed_videos}/{series.published_videos} videos</span> : null}
      {progress?.published_lessons ? <span><PortalIcon name="file" />{progress.completed_lessons}/{progress.published_lessons} lessons</span> : null}
      {!ready && <span>{entry.availability === 'access_unavailable' ? 'Contact support to restore access.' : 'Your educator is preparing this course.'}</span>}
    </p>
    {ready && total > 0 && <div className="lp-progress-row"><progress value={percent} max={100} aria-label={`${entry.course_title} progress`} /><span>{percent}%</span></div>}
    <div className="lp-card-actions">
      {ready && entry.learning_course_slug && series?.published_videos ? <Link className="lp-enroll" to={`/lms/videos/${entry.learning_course_slug}`}>
        {series.completed_videos ? 'Continue series' : 'Start series'}</Link> : null}
      {ready && entry.learning_course_slug && entry.resume_lesson_slug && progress ? <Link className={series?.published_videos ? 'lp-ghost' : 'lp-enroll'}
        to={`/lms/learn/${entry.learning_course_slug}/${entry.resume_lesson_slug}/`}>{progress.completed_lessons ? 'Resume lesson' : 'Start lessons'}</Link> : null}
    </div>
  </article>
}

function MyLearning({ dashboard }: { dashboard: ReturnType<typeof usePortalData<Dashboard>> }) {
  const [page, setPage] = useState(1)
  const courses = usePortalData<Page<Enrollment>>(`/lms/v1/my-learning/?page=${page}`)
  const rows = courses.data?.results ?? []
  const completed = rows.filter(entry => { const p = courseProgress(entry); return p.total > 0 && p.done >= p.total }).length
  const active = rows.filter(entry => { const p = courseProgress(entry); return p.done > 0 && p.done < p.total }).length
  return <div className="lp-page">
    <PageHeader icon="layers" title="My Learning" actions={<Link to="/lms/catalog" className="lp-ghost">Browse courses</Link>}>
      Your enrolled courses, progress, streak and upcoming work in one place.
    </PageHeader>
    {courses.data && courses.data.count > 0 && <StatChips items={[
      { icon: 'layers', label: 'Enrolled', value: courses.data.count },
      { icon: 'flame', label: 'In progress', value: active },
      { icon: 'trophy', label: 'Completed', value: completed },
    ]} />}
    <RequestStatus {...courses} />
    {courses.data && <>
      {courses.data.count ? <div className="lp-card-grid">
        {rows.map((entry, index) => <LessonCard key={entry.enrollment_id} entry={entry} index={index} />)}
      </div> : <EmptyState icon="book" title="No enrollments yet" action={<Link className="lp-yellow" to="/lms/catalog">Explore the catalog <PortalIcon name="arrow" /></Link>}>
        Choose a course to start learning. Your progress will appear here.
      </EmptyState>}
      {(courses.data.previous || courses.data.next) && <nav className="lp-pager" aria-label="Enrollment pages">
        <button className="lp-ghost" disabled={!courses.data.previous} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button className="lp-ghost" disabled={!courses.data.next} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
    <h2 className="lp-subhead">Your week</h2>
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
    <PageHeader icon="book" title="Course catalog" actions={<Link className="lp-ghost" to="/lms/courses/">Programs and pricing</Link>}>
      Find a course, open its playlist or lessons, and keep learning at your pace.
    </PageHeader>
    <RequestStatus {...catalog} />
    {catalog.data && <>
      <div className="lp-filters lp-filter-bar">
        <label>Search courses<input type="search" placeholder="Python, React, GenAI…" value={search} onChange={event => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} /></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {[...new Set(courses.map(course => course.category))].sort().map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Level<select value={level} onChange={event => setLevel(event.target.value)}>
          <option value="">All levels</option>
          {[...new Set(courses.map(course => course.level))].sort().map(value => <option key={value}>{value}</option>)}
        </select></label>
      </div>
      <p role="status" className="lp-result-count">{results.length ? `${results.length} ${results.length === 1 ? 'course' : 'courses'}` : 'No courses match.'}</p>
      {results.length === 0 && <EmptyState icon="search" title="No courses match your search"
        action={<button type="button" className="lp-ghost" onClick={() => { setParams({}, { replace: true }); setCategory(''); setLevel('') }}>Clear filters</button>}>
        Try another keyword or clear the filters.
      </EmptyState>}
      <div className="lp-card-grid">{results.map((course, index) => {
        const study = courseStudyLink(course)
        const enroll = !study && course.commerce_course_slug ? `/lms/enroll/${course.commerce_course_slug}` : null
        const destination = study || enroll
        return <article className={`lp-course-card lp-tone-${index % 4}`} key={course.slug}>
          <div className="lp-course-top">
            <span className="lp-course-icon"><PortalIcon name={course.video_count ? 'video' : 'book'} /></span>
            {study ? <Badge tone="success">Open to you</Badge> : enroll ? <Badge tone="info">Enrollment required</Badge> : <Badge>Coming soon</Badge>}
          </div>
          <p className="lp-eyebrow">{course.category} {'·'} {course.level}</p>
          <h2>{destination ? <Link to={destination}>{course.title}</Link> : course.title}</h2>
          <p className="lp-summary">{course.summary}</p>
          <p className="lp-course-meta">
            {course.video_count > 0 && <span><PortalIcon name="play" />{course.video_count} videos</span>}
            {course.published_count > 0 && <span><PortalIcon name="file" />{course.published_count} lessons</span>}
            {course.effort_hours ? <span><PortalIcon name="clock" />{course.effort_hours} hrs</span> : null}
          </p>
          {course.skills.length > 0 && <ul className="lp-skill-list" aria-label="Skills">{course.skills.slice(0, 4).map(skill => <li key={skill}>{skill}</li>)}</ul>}
          <div className="lp-card-actions">
            {study && <Link to={study} className="lp-enroll">{course.video_count ? 'Open playlist' : course.published_count ? 'Open lessons' : 'Course overview'}</Link>}
            {study && course.video_count > 0 && course.published_count > 0 &&
              <Link to={courseReadingLink(course)} className="lp-ghost">Read lessons</Link>}
            {enroll && <Link to={enroll} className="lp-enroll">Enrollment options</Link>}
            {!destination && <span className="lp-muted">Enrollment is currently unavailable.</span>}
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
    <PageHeader icon="award" title="Certificates">Download, share and verify the certificates you have earned.</PageHeader>
    <div className="lp-quick-links">
      <Link to="/lms/certificates/apply#apply"><PortalIcon name="file" /><span><strong>Apply for a certificate</strong><small>Request an institute certificate after your course.</small></span></Link>
      <Link to="/lms/certificates/verify/"><PortalIcon name="shield" /><span><strong>Verify a certificate</strong><small>Check any Coding Hub certificate ID.</small></span></Link>
    </div>
    <h2 className="lp-subhead">Institute certificates</h2>
    <RequestStatus {...institute} />
    {error && <p role="alert" className="lp-field-error">{error}</p>}
    {institute.data && <>
      {institute.data.certificates.length === 0 && <p className="lp-muted">No institute certificates issued yet.</p>}
      <div className="lp-card-grid">{institute.data.certificates.map(record => <article className="lp-cert-card" key={record.code}>
        <div className="lp-course-top"><span className="lp-course-icon"><PortalIcon name="award" /></span>
          {record.status === 'valid' ? <Badge tone="success">Valid</Badge> : <Badge tone="danger">Revoked</Badge>}</div>
        <h3>{record.course_name}</h3>
        <dl className="lp-facts"><dt>Certificate ID</dt><dd>{record.code}</dd>
          <dt>Issued on</dt><dd><time dateTime={record.issued_on}>{new Date(record.issued_on).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</time></dd></dl>
        <div className="lp-card-actions">
          {record.status === 'valid' && <button className="lp-enroll" disabled={!!downloading}
            onClick={() => void download(record.code)}>{downloading === record.code ? 'Preparing PDF…' : 'Download PDF'}</button>}
          <Link className="lp-ghost" to={`/lms/certificates/verify/?id=${encodeURIComponent(record.code)}`}>Verification status</Link>
        </div>
      </article>)}</div>
      {institute.data.applications.length > 0 && <>
        <h2 className="lp-subhead">Applications</h2>
        <ul className="lp-rows">{institute.data.applications.map(record => <li key={record.id}>
          <span><strong>{record.course_name}</strong>{record.staff_note && <small>{record.staff_note}</small>}</span>
          {record.status === 'pending' ? <Badge tone="warning">Awaiting review</Badge> : record.status === 'approved' ? <Badge tone="success">Approved</Badge> : <Badge tone="danger">Rejected</Badge>}
        </li>)}</ul>
      </>}
    </>}
    <h2 className="lp-subhead">Course completion certificates</h2>
    <RequestStatus {...issued} />
    {issued.data && (issued.data.length ? <div className="lp-card-grid">{issued.data.map(record =>
      <article className="lp-cert-card" key={record.certificate_id}>
        <div className="lp-course-top"><span className="lp-course-icon"><PortalIcon name="trophy" /></span><Badge tone="success">Earned</Badge></div>
        <h3>{record.course_name}</h3>
        <dl className="lp-facts"><dt>Completed</dt><dd>{new Date(record.completed_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</dd>
          <dt>Certificate ID</dt><dd>{record.certificate_id}</dd></dl>
        <div className="lp-card-actions"><Link className="lp-enroll" to={`/lms/certificates/${record.course_slug}`}>View certificate</Link></div>
      </article>
    )}</div> : <EmptyState icon="trophy" title="No certificates yet" action={<Link className="lp-yellow" to="/lms/my-learning">Continue learning <PortalIcon name="arrow" /></Link>}>
      Finish every video in a course series and your certificate is issued automatically.
    </EmptyState>)}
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
    <section className="lp-profile-hero ui-on-dark">
      <LearnerAvatar user={user} />
      <div><h1>{learnerName(user)}</h1><p>{user.email || user.username}</p></div>
      <Link className="lp-ghost" to="/lms/forgot-password">Reset password</Link>
    </section>
    <section className="lp-panel lp-profile">
      <h2>Account</h2>
      <dl className="lp-facts"><dt>Username</dt><dd>{user.username}</dd><dt>Email</dt><dd>{user.email || 'Not provided'}</dd>
        <dt>Phone</dt><dd>{user.phone || 'Not provided'}</dd></dl>
      <form onSubmit={save}>
        <div className="lp-entry-row">
          <label>First name<input autoComplete="given-name" maxLength={150} value={first} onChange={event => setFirst(event.target.value)} /></label>
          <label>Last name<input autoComplete="family-name" maxLength={150} value={last} onChange={event => setLast(event.target.value)} /></label>
        </div>
        {message && <p role={failed ? 'alert' : 'status'} className={failed ? 'lp-field-error' : 'lp-success'}>{message}</p>}
        <button className="lp-enroll" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
    </section>
    <ProfileDetails />
  </div>
}

function ProfileScreen() {
  const profile = usePortalData<{ user: User }>('/auth/profile/')
  if (profile.data) return <Profile user={profile.data.user} />
  return <div className="lp-page"><PageHeader icon="user" title="Profile" /><RequestStatus {...profile} /></div>
}

const navigation: { label: string; to: string; icon: IconName }[] = [
  { label: 'Dashboard', to: '/lms/', icon: 'home' },
  { label: 'My Learning', to: '/lms/my-learning', icon: 'layers' },
  { label: 'Courses', to: '/lms/catalog', icon: 'book' },
  { label: 'Classes', to: '/lms/classes', icon: 'calendar' },
  { label: 'Certificates', to: '/lms/certificates', icon: 'award' },
  { label: 'Projects', to: '/lms/projects/', icon: 'code' },
  { label: 'Interview Prep', to: '/lms/interview/', icon: 'user' },
  { label: 'Jobs & Internships', to: '/lms/latest-jobs/', icon: 'jobs' },
  // The discussion forum arrives in Phase 5; until then this opens the newsletter, so it is named for what it opens.
  { label: 'Newsletter', to: '/lms/newsletter/', icon: 'community' },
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

  return <div className={`lp-shell lp-workspace${collapsed ? ' lp-collapsed' : ''}`} key={user.id}
    onClickCapture={event => portalLinkClick(event, navigate)}>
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
        <Link className="lp-yellow" to="/lms/courses/">View Programs <PortalIcon name="arrow" /></Link>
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
      <PortalEmbedContext.Provider value={true}>
      <Routes>
        <Route index element={<DashboardHome user={user} dashboard={dashboard} />} />
        <Route path="my-learning" element={<main className="lp-main"><MyLearning dashboard={dashboard} /></main>} />
        <Route path="catalog" element={<main className="lp-main"><CourseCatalog /></main>} />
        <Route path="classes" element={<main className="lp-main"><LiveClasses /></main>} />
        <Route path="payments" element={<main className="lp-main"><Payments /></main>} />
        <Route path="certificates" element={<main className="lp-main"><Certificates /></main>} />
        <Route path="profile" element={<main className="lp-main"><ProfileScreen /></main>} />
        <Route path="learn/:course/:slug?" element={<Learning portal />} />
        <Route path="videos/:course" element={<main className="lp-main"><VideoSeries /></main>} />
        <Route path="certificates/apply" element={<InstituteCertificates />} />
        <Route path="*" element={<main className="lp-page lp-main"><EmptyState icon="search" title="Page unavailable" action={<Link className="lp-yellow" to="/lms/">Back to dashboard <PortalIcon name="arrow" /></Link>}>This page does not exist or has moved.</EmptyState></main>} />
        {/* Site pages (courses, projects, interview prep, jobs…) open inside the portal at /lms/<path>. */}
        {siteRoutes(true)}
      </Routes>
      </PortalEmbedContext.Provider>
    </div>
  </div>
}
