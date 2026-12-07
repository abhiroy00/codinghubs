import { useState, type FormEvent } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { useAuth } from '../../frontend/src/lib/auth-context'
import type { User } from '../../frontend/src/lib/types'
import { Learning } from '../../frontend/src/learning/Learning'
import { LiveClasses } from './LiveClasses'
import { DashboardSummary } from './Dashboard'
import { Payments } from './Payments'
import { ProfileDetails } from './ProfileDetails'
import { VideoSeries } from './VideoSeries'
import { RequestStatus, usePortalData } from './portal-data'
import './portal.css'

interface Enrollment {
  enrollment_id: number
  course_title: string
  learning_course_slug: string | null
  availability: 'ready' | 'materials_pending' | 'access_unavailable'
  resume_lesson_slug: string | null
  progress: { published_lessons: number; completed_lessons: number } | null
  video_series: { published_videos: number; completed_videos: number } | null
}

interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
interface CatalogCourse {
  slug: string
  title: string
  summary: string
  category: string
  level: string
  skills: string[]
  published_count: number
  video_count: number
  requires_enrollment: boolean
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
  return <article className="lp-panel">
    <h2>{entry.course_title}</h2>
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

function MyLearning() {
  const [page, setPage] = useState(1)
  const courses = usePortalData<Page<Enrollment>>(`/lms/v1/my-learning/?page=${page}`)
  return <div className="lp-page">
    <div className="lp-heading"><h1>My Learning</h1><Link to="/lms/catalog" className="lp-button lp-secondary">Browse courses</Link></div>
    <DashboardSummary />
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
  </div>
}

function CourseCatalog() {
  const catalog = usePortalData<CatalogCourse[]>('/learning/courses/')
  const [search, setSearch] = useState('')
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
        <label>Search courses<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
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
      <div className="lp-grid">{results.map(course => <article className="lp-panel lp-catalog-card" key={course.slug}>
        <p className="lp-muted">{course.category} · {course.level}</p>
        <h2>{course.title}</h2>
        <p>{course.summary}</p>
        <div className="lp-actions">
          {course.video_count > 0 && <Link to={`/lms/videos/${course.slug}`} className="lp-button">Watch video series</Link>}
          {course.published_count > 0 || !course.video_count ?
            <Link to={`/lms/learn/${course.slug}/`} className="lp-button lp-secondary">Course overview</Link> : null}
          {course.requires_enrollment && course.commerce_course_slug &&
            <Link className="lp-button" to={`/enroll/${course.commerce_course_slug}`}>Enrollment options</Link>}
        </div>
      </article>)}</div>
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

export function StudentPortal() {
  const { user, logout } = useAuth()
  if (!user) return null
  return <div className="lp-shell" key={user.id}>
    <a className="lp-skip" href="#lp-main">Skip to content</a>
    <header className="lp-header">
      <Link to="/lms/" className="lp-brand">Coding Hub Learn</Link>
      <nav aria-label="Student portal">
        <NavLink to="/lms/" end>My Learning</NavLink>
        <NavLink to="/lms/catalog">Catalog</NavLink>
        <NavLink to="/lms/classes">Classes</NavLink>
        <NavLink to="/lms/payments">Payments</NavLink>
        <NavLink to="/lms/certificates">Certificates</NavLink>
        <NavLink to="/lms/profile">Profile</NavLink>
      </nav>
      <button className="lp-button lp-secondary" onClick={logout}>Sign out</button>
    </header>
    <div id="lp-main" tabIndex={-1}>
      <Routes>
        <Route index element={<main><MyLearning /></main>} />
        <Route path="catalog" element={<main><CourseCatalog /></main>} />
        <Route path="classes" element={<main><LiveClasses /></main>} />
        <Route path="payments" element={<main><Payments /></main>} />
        <Route path="certificates" element={<main><Certificates /></main>} />
        <Route path="profile" element={<main><ProfileScreen /></main>} />
        <Route path="learn/:course/:slug?" element={<Learning portal />} />
        <Route path="videos/:course" element={<main><VideoSeries /></main>} />
        <Route path="*" element={<main className="lp-page"><h1>Page unavailable</h1><Link to="/lms/">Back to My Learning</Link></main>} />
      </Routes>
    </div>
  </div>
}
