import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { adminApi, adminTokens, logoutAdminSession, workspaceApi } from './api'
import { CampaignsPage } from './CampaignsPage'
import { CertificatesPage } from './CertificatesPage'
import { BlogEditor } from './content/BlogEditor'
import { CaseEditor } from './content/CaseEditor'
import { ContentList } from './content/ContentList'
import { ContentDashboard } from './content/Dashboard'
import { SITE_URL } from './content/liveUrl'
import { ChangePassword } from './content/ChangePassword'
import { GuideEditor, ProjectEditor } from './content/ShopEditors'
import { ShopList } from './content/ShopLists'
import { CoursesPage, DataPage, LeadsPage, Overview } from './pages'
import { QuestionManager } from './content/QuestionManager'
import { TutorBookingsPage } from './TutorBookingsPage'
import { TutorsPage } from './TutorsPage'
import { JobsPage } from './JobsPage'
import { LearningList } from './learning/LearningList'
import { MobileWorkspace } from './learning/MobileWorkspace'
import { VideoSeriesDetail, VideoSeriesList } from './learning/VideoSeriesAdmin'
const ResearchDesk = lazy(() => import('./learning/ResearchDesk').then(m => ({default:m.ResearchDesk})))
const LearningEditor = lazy(() => import('./learning/LearningEditor').then(m => ({default:m.LearningEditor})))
import { AssignmentReviewEditor, AssignmentReviewQueue } from './learning/AssignmentReviews'
import { DoubtReviewQueue } from './learning/DoubtReviews'
import { Announcements } from './learning/Announcements'
import { StudioAdmin } from './StudioAdmin'
import { BatchDirectory, BatchTimetable, EducatorDirectory, SessionRoster } from './batches/BatchWorkspace'
import { EducatorWorkspace } from './batches/EducatorWorkspace'
import { OrganizationDetail, OrganizationList } from './organizations'
import { AuditLogPage, UsersPage, type Role } from './people'
import { RoleHome } from './RoleHome'
import { SeoReport } from './SeoReport'
import './admin.css'

const NewsletterAdmin = lazy(() => import('./CommunityAdmin').then(m=>({default:m.NewsletterAdmin})))
const CourseEditor = lazy(() => import('./CourseEditor').then(m=>({default:m.CourseEditor})))
const BrochureAdmin = lazy(() => import('./CommunityAdmin').then(m=>({default:m.BrochureAdmin})))

// `roles` limits an item to those panel roles; items without it are for every staff account.
const NAV: { heading: string; items: { to: string; label: string; icon: string; end?: boolean; count?: 'blogs' | 'cases'; roles?: Role[] }[] }[] = [
  {
    heading: 'Main',
    items: [
      { to: '/', label: 'Dashboard', icon: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z', end: true },
      { to: '/interview-studio', label: 'Interview Studio', icon: 'M4 5h16v14H4V5Zm3 4 3 3-3 3m6 0h4' },
    ],
  },
  {
    heading: 'Leads & courses',
    items: [
      { to: '/leads', label: 'Manage Leads', icon: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm-12 9c0-3.3 3.6-5 8-5s8 1.7 8 5v1H4v-1Z' },
      { to: '/offers', label: 'Course Offers', icon: 'M3 12 12 3h9v9l-9 9-9-9Zm14-5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z' },
      { to: '/certificates', label: 'Certificates', icon: 'M4 4h16v12H4V4Zm4 16 4-2 4 2v-4H8v4Zm0-12h8M8 11h5' },
      { to: '/enrollments', label: 'Enrollments', icon: 'M12 3 2 8l10 5 8-4v6h2V8L12 3Zm-6 9.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.5l-6 3-6-3Z' },
      { to: '/batches', label: 'Batches & attendance', icon: 'M3 5h18v16H3V5Zm3 4v2h12V9H6Zm0 5v2h4v-2H6Z' },
      { to: '/educators', label: 'Educators', icon: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm-12 9c0-3.3 3.6-5 8-5s8 1.7 8 5v1H4v-1Z' },
      { to: '/orders', label: 'Course Orders', icon: 'M7 4h10l1 4H6l1-4ZM5 10h14l-1 10H6L5 10Z' },
      { to: '/organizations', label: 'Organizations', icon: 'M3 21V8l9-5 9 5v13h-7v-6h-4v6H3Zm5-9h2v2H8v-2Zm6 0h2v2h-2v-2Z' },
      { to: '/users', label: 'Users', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4 0-8 2-8 5v1h16v-1c0-3-4-5-8-5Z' },
      { to: '/newsletter', label: 'Newsletter', icon: 'M3 5h18v14H3V5Zm0 0 9 7 9-7' },
      { to: '/courses', label: 'Courses', icon: 'M4 5h16v3H4V5Zm0 5h16v3H4v-3Zm0 5h10v3H4v-3Z' },
      { to: '/jobs', label: 'Latest Jobs', icon: 'M9 4h6a2 2 0 0 1 2 2v1h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h3V6a2 2 0 0 1 2-2Zm0 3h6V6H9v1Zm-4 5v6h14v-6H5Z' },
      { to: '/questions', label: 'Interview Questions', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 6a3 3 0 1 1 6 0 3 3 0 0 1-6 0Zm10 15H7v-6h10v6Z' },
    ],
  },
  {
    heading: 'Blog / Insights',
    items: [
      { to: '/blogs', label: 'All Posts', icon: 'M4 4h13l3 3v13H4V4Zm3 5v2h10V9H7Zm0 4v2h10v-2H7Z', end: true, count: 'blogs' },
      { to: '/blogs/create', label: 'Write New Post', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 4v3h3v2h-3v3h-2v-3H8v-2h3V8h2Z' },
    ],
  },
  {
    heading: 'Case Studies',
    items: [
      { to: '/case-studies', label: 'All Case Studies', icon: 'M4 7h16v13H4V7Zm4-3h8v2H8V4Zm-1 6v2h10v-2H7Z', end: true, count: 'cases' },
      { to: '/case-studies/create', label: 'Add New Study', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 4v3h3v2h-3v3h-2v-3H8v-2h3V8h2Z' },
    ],
  },
  {
    heading: 'Projects & guides',
    items: [
      { to: '/projects', label: 'Projects', icon: 'M4 5h16v3H4V5Zm0 5h16v9H4v-9Zm3 2v2h10v-2H7Z' },
      { to: '/project-guides', label: 'Project Guides', icon: 'M5 3h11l3 3v15H5V3Zm3 6v2h8V9H8Zm0 4v2h8v-2H8Z' },
    ],
  },
  {
    heading: 'Tutors',
    items: [
      { to: '/tutor-bookings', label: 'Tutor Bookings', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-3.3 3.6-5 8-5s8 1.7 8 5v1H4v-1Zm14-11h4m-2-2v4' },
      { to: '/tutors', label: 'Tutors', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-3.3 3.6-5 8-5s8 1.7 8 5v1H4v-1Z' },
    ],
  },
  {
    heading: 'Learning platform',
    items: [
      { to: '/mobile-workspace', label: 'Mobile workspace', icon: 'M7 2h10v20H7V2Zm2 3v12h6V5H9Zm2 14v1h2v-1h-2Z' },
      { to: '/learning-research', label: 'Research & PDF registry', icon: 'M4 4h16v16H4V4Zm3 3v2h10V7H7Zm0 4v2h10v-2H7Z' },
      { to: '/learning', label: 'Generative AI curriculum', icon: 'M4 4h16v16H4V4Zm3 3v2h10V7H7Zm0 4v2h10v-2H7Zm0 4v2h6v-2H7Z' },
      { to: '/video-series', label: 'Video series', icon: 'M4 5h16v12H4V5Zm6 3v6l5-3-5-3ZM8 20h8' },
      { to: '/learning-reviews', label: 'Assignment reviews', icon: 'M4 4h16v16H4V4Zm3 3v2h10V7H7Zm0 4v2h10v-2H7Zm0 4v2h6v-2H7Z' },
      { to: '/doubt-discussions', label: 'Doubt discussions', icon: 'M4 4h16v13H8l-4 4V4Zm4 4h8v2H8V8Zm0 4h6v2H8v-2Z' },
      { to: '/announcements', label: 'Announcements', icon: 'M3 10v4h3l5 4V6l-5 4H3Zm11-1a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12' },
    ],
  },
  {
    heading: 'Settings',
    items: [
      { to: '/seo-report', label: 'SEO report', icon: 'M10 4a6 6 0 1 0 3.5 10.9l4.3 4.3 1.4-1.4-4.3-4.3A6 6 0 0 0 10 4Zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z' },
      { to: '/audit-log', label: 'Audit log', icon: 'M5 3h11l3 3v15H5V3Zm3 6v2h8V9H8Zm0 4v2h8v-2H8Zm0 4v2h5v-2H8Z', roles: ['super_admin'] },
      { to: '/change-password', label: 'Change Password', icon: 'M7 14a4 4 0 1 1 3.9-5H21v3h-2v2h-3v-2h-5.1A4 4 0 0 1 7 14Zm0-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z' },
    ],
  },
]

interface WorkspaceIdentity {
  id: number
  name: string
  roles: Role[]
  email: string
  staff: boolean
  educator: boolean
  can_view_educators: boolean
}

/** A fresh, empty editor every time the create page is opened, including right after Publish Now. */
function NewBlog() {
  return <BlogEditor key={useLocation().key} />
}

export function AdminApp() {
  const location = useLocation()
  const [authed, setAuthed] = useState(() => !!adminTokens.access())
  const [identity, setIdentity] = useState<WorkspaceIdentity>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const educatorPath = /^\/educator(?:\/|$)/.test(location.pathname)

  useEffect(() => {
    document.title = 'Admin Panel | Coding Hubs'
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const onLogout = () => { setIdentity(undefined); setAuthed(false); setError('') }
    window.addEventListener('admin-logout', onLogout)
    return () => {
      document.head.removeChild(meta)
      window.removeEventListener('admin-logout', onLogout)
    }
  }, [])

  useEffect(() => {
    if (!authed) return
    let active = true
    workspaceApi.get<WorkspaceIdentity>('/workspace/').then(({ data }) => {
      if (active) setIdentity(data)
    }).catch(() => {
      if (active) setError('Unable to verify access to this workspace. Retry or sign in with an authorized account.')
    })
    return () => { active = false }
  }, [authed, retry])

  function logout() {
    setIdentity(undefined)
    setError('')
    setAuthed(false)
    void logoutAdminSession().catch(() => {
      // Local credentials are cleared even if the revocation request fails.
    })
  }

  if (!authed) return <Login onDone={() => setAuthed(true)} />
  if (!identity) return <div className="ad-login"><div className="ad-login-card">
    {error ? <><p role="alert">{error}</p><button className="ad-btn" onClick={() => { setError(''); setRetry(value => value + 1) }}>Retry</button>
      <button className="ad-btn" onClick={logout}>Sign out</button></> : <p role="status">Checking workspace access…</p>}
  </div></div>
  if (identity.educator && (educatorPath || !identity.staff)) {
    return <EducatorWorkspace name={identity.name} staff={identity.staff} onLogout={logout} />
  }
  if (!identity.staff) return <RoleHome name={identity.name} email={identity.email} roles={identity.roles} onLogout={logout} />
  return <Shell identity={identity} onLogout={logout} />
}

/** One sign-in for admins, instructors, mentors and placement officers. The account's roles decide what opens next. */
function Login({ onDone }: { onDone: () => void }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await adminApi.post('/login/', { identifier, password })
      adminTokens.set(data.access, data.refresh)
      onDone()
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status
      setError(status === 429 ? 'Too many attempts. Please wait a minute and try again.' : 'Invalid sign-in credentials.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ad-login">
      <form className="ad-login-card" onSubmit={submit}>
        <div className="ad-logo">
          <img src="/assets/coding-hubs-school-of-ai-logo-wide.png" alt="Coding Hubs School of AI" width={720} height={208} />
        </div>
        <h1>Staff sign in</h1>
        <p>For admins, instructors, mentors and placement officers. Students sign in on the website.</p>
        <label htmlFor="ad-identifier">Email or username</label>
        <input id="ad-identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        <label htmlFor="ad-pass">Password</label>
        <div className="ad-pass">
          <input id="ad-pass" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        {error && (
          <p className="ad-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="ad-btn ad-btn-primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

function Shell({ identity, onLogout }: { identity: WorkspaceIdentity; onLogout: () => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [counts, setCounts] = useState<{ blogs?: number; cases?: number }>({})
  const [open, setOpen] = useState(false)
  const { name, email } = identity
  const activeItem = NAV.flatMap((group) => group.items)
    .filter((item) => location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(`${item.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  const pageTitle = activeItem?.to === '/blogs' ? 'Blog Posts'
    : activeItem?.to === '/case-studies' ? 'Case Studies'
    : activeItem?.label ?? (location.pathname === '/content' ? 'Content Overview' : 'Admin Panel')
  const signOut = () => { onLogout(); navigate('/') }
  useEffect(() => {
    adminApi.get('/content/stats/').then((r) => setCounts({ blogs: r.data.blogs.total, cases: r.data.case_studies.total })).catch(() => undefined)
    setOpen(false)
  }, [location.pathname])
  const initial = (name || email || 'A').trim()[0]?.toUpperCase()
  return (
    <div className="ad-shell">
      <aside className={`ad-side${open ? ' open' : ''}`}>
        <div className="ad-brand">
          <img src="/assets/coding-hubs-school-of-ai-logo.jpeg" alt="" width={42} height={42} />
          <div className="ad-brand-copy"><strong>Coding<span>Hub</span></strong><small>School of AI · Admin</small></div>
          <button type="button" className="ad-menu-btn" aria-expanded={open} aria-controls="ad-nav" onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Menu'}</button>
        </div>
        <nav aria-label="Admin sections" id="ad-nav">
          {NAV.map((g) => (
            <div key={g.heading} className="ad-nav-group">
              <p className="ad-nav-head">{g.heading}</p>
              {g.items.filter(n => (n.to !== '/educators' || identity.can_view_educators) && (!n.roles || n.roles.some(r => identity.roles.includes(r)))).map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'on' : '')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} /></svg>
                  <span>{n.label}</span>
                  {n.count && counts[n.count] !== undefined && <em className="ad-count-pill">{counts[n.count]}</em>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="ad-side-user">
          {identity.educator && <Link to="/educator/batches">Educator workspace</Link>}
          <div className="ad-user-card">
            <span className="ad-avatar" aria-hidden="true">{initial}</span>
            <span className="ad-user-text"><strong>{name || 'Admin'}</strong>{email && <small>{email}</small>}</span>
          </div>
          <button type="button" className="ad-signout" onClick={signOut}>⎋ Sign Out</button>
          <div className="ad-side-foot">
            <a href={SITE_URL} target="_blank" rel="noopener noreferrer">View website ↗</a>
            <a href="/admin/" target="_blank" rel="noopener noreferrer">Django admin ↗</a>
          </div>
        </div>
      </aside>
      <div className="ad-main">
        <header className="ad-top">
          <p className="ad-page-title">{pageTitle}</p>
          <div className="ad-top-actions">
            <a className="ad-view-site" href={SITE_URL} target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7m0-7L10 14M10 4H4v16h16v-6" /></svg>
              View Site
            </a>
            <button type="button" className="ad-top-signout" onClick={signOut} aria-label="Sign out" title="Sign out">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6m4-12 4 4-4 4m-6-4h12" /></svg>
            </button>
          </div>
        </header>
        <main className="ad-content">
          <Suspense fallback={<p role="status">Loading admin workspace…</p>}><Routes>
            <Route path="batches" element={<BatchDirectory root="/batches" staff />} />
            <Route path="batches/:batchId" element={<BatchTimetable root="/batches" />} />
            <Route path="batches/:batchId/sessions/:sessionId" element={<SessionRoster root="/batches" />} />
            {identity.can_view_educators && <Route path="educators" element={<EducatorDirectory />} />}
            <Route path="mobile-workspace" element={<MobileWorkspace />} />
            <Route path="learning" element={<LearningList />} />
            <Route path="learning-research" element={<ResearchDesk />} />
            <Route path="video-series" element={<VideoSeriesList />} />
            <Route path="video-series/:id" element={<VideoSeriesDetail key={location.pathname} />} />
            <Route path="learning-reviews" element={<AssignmentReviewQueue />} />
            <Route path="doubt-discussions" element={<DoubtReviewQueue />} />
            <Route path="announcements" element={<Announcements />} />
            <Route path="learning-reviews/:id" element={<AssignmentReviewEditor key={location.pathname} />} />
            <Route path="learning/:id" element={<LearningEditor key={location.pathname} />} />
            <Route index element={<Overview />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="offers" element={<CampaignsPage />} />
            <Route path="certificates" element={<CertificatesPage />} />
            <Route
              path="enrollments"
              element={
                <DataPage
                  title="Enrollments"
                  endpoint="/enrollments/"
                  columns={[
                    { key: 'enrolled_at', label: 'Date', date: true },
                    { key: 'user', label: 'User' },
                    { key: 'email', label: 'Email' },
                    { key: 'course', label: 'Course' },
                    { key: 'payment_status', label: 'Payment', badge: true },
                  ]}
                />
              }
            />
            <Route
              path="orders"
              element={
                <DataPage
                  title="Orders"
                  endpoint="/orders/"
                  filters={[{ name: 'status', label: 'All statuses', options: ['created', 'paid', 'failed'] }]}
                  columns={[
                    { key: 'created_at', label: 'Date', date: true },
                    { key: 'razorpay_order_id', label: 'Order ID' },
                    { key: 'user', label: 'User' },
                    { key: 'course', label: 'Course' },
                    { key: 'status', label: 'Status', badge: true },
                  ]}
                />
              }
            />
            <Route path="users" element={<UsersPage canManageRoles={identity.roles.includes('super_admin')} currentUserId={identity.id} />} />
            {identity.roles.includes('super_admin') && <Route path="audit-log" element={<AuditLogPage />} />}
            <Route path="seo-report" element={<SeoReport />} />
            <Route path="organizations" element={<OrganizationList canCreate root="/organizations" />} />
            <Route path="organizations/:id" element={<OrganizationDetail key={location.pathname} platform root="/organizations" />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/new" element={<CourseEditor key="new" />} />
            <Route path="courses/:id/edit" element={<CourseEditor key={location.pathname} />} />
            <Route path="courses/:id/brochure" element={<BrochureAdmin key={location.pathname} />} />
            <Route path="newsletter" element={<NewsletterAdmin />} />
            <Route path="questions" element={<QuestionManager />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="interview-studio" element={<StudioAdmin />} />
            <Route path="content" element={<ContentDashboard />} />
            <Route path="blogs" element={<ContentList kind="blogs" />} />
            <Route path="blogs/create" element={<NewBlog />} />
            <Route path="blogs/edit/:id" element={<BlogEditor />} />
            <Route path="case-studies" element={<ContentList kind="case-studies" />} />
            <Route path="case-studies/create" element={<CaseEditor key="new-case" />} />
            <Route path="case-studies/edit/:id" element={<CaseEditor />} />
            <Route path="projects" element={<ShopList kind="projects" />} />
            <Route path="projects/create" element={<ProjectEditor key="new-project" />} />
            <Route path="projects/edit/:id" element={<ProjectEditor />} />
            <Route path="project-guides" element={<ShopList kind="project-guides" />} />
            <Route path="project-guides/create" element={<GuideEditor key="new-guide" />} />
            <Route path="project-guides/edit/:id" element={<GuideEditor />} />
            <Route path="tutor-bookings" element={<TutorBookingsPage />} />
            <Route path="tutors" element={<TutorsPage />} />
            <Route path="change-password" element={<ChangePassword onDone={onLogout} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes></Suspense>
        </main>
      </div>
    </div>
  )
}
