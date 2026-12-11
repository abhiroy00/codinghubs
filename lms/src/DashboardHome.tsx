import { Link } from 'react-router-dom'
import type { User } from '../../frontend/src/lib/types'
import type { CatalogCourse, Enrollment, Page } from './StudentPortal'
import { courseStudyLink, enrollmentStudyLink } from './course-links'
import { plural, UpcomingWork, WeeklyGoal, type Dashboard } from './Dashboard'
import { clock, type Series } from './VideoSeries'
import { CourseArtwork, courseImage, PortalIcon, type IconName } from './portal-visuals'
import { RequestStatus, usePortalData } from './portal-data'
import { AnalyticsPreview } from './LearningAnalytics'

const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

export function enrollmentProgress(entry: Enrollment) {
  const total = (entry.progress?.published_lessons ?? 0) + (entry.video_series?.published_videos ?? 0)
  const done = (entry.progress?.completed_lessons ?? 0) + (entry.video_series?.completed_videos ?? 0)
  return { total, done, percent: total ? Math.round(done / total * 100) : 0 }
}

export function categoryIcon(category: string): IconName {
  const text = category.toLowerCase()
  if (text.includes('artificial') || text.includes('ai') || text.includes('data')) return 'chip'
  if (text.includes('security')) return 'lock'
  if (text.includes('cloud') || text.includes('infrastructure')) return 'layers'
  return 'code'
}

const thumbnail = (youtubeId: string) => `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`

/** The course the learner should resume: an unfinished one they have started, then any unfinished, then any ready one. */
function currentEnrollment(enrollments: Enrollment[], dashboard?: Dashboard) {
  const ready = enrollments.filter(entry => entry.availability === 'ready' && entry.learning_course_slug)
  const lessonCourse = dashboard?.continue[0]?.course_slug
  return ready.find(entry => entry.learning_course_slug === lessonCourse)
    ?? ready.find(entry => { const { done, total } = enrollmentProgress(entry); return done > 0 && done < total })
    ?? ready.find(entry => { const { done, total } = enrollmentProgress(entry); return done < total })
    ?? ready[0]
}

function ResumeCard({ title, eyebrow, nextLabel, nextTitle, done, total, unit, to, image }: {
  title: string; eyebrow: string; nextLabel: string; nextTitle?: string; done: number; total: number; unit: string; to: string; image?: string
}) {
  const percent = total ? Math.round(done / total * 100) : 0
  return <section className="lp-hero" aria-labelledby="resume-heading">
    <Link to={to} className="lp-hero-media" tabIndex={-1} aria-hidden="true">
      {image && <img src={image} alt="" width={480} height={270} />}
      <span className="lp-hero-play"><PortalIcon name="play" /></span>
    </Link>
    <div className="lp-hero-body">
      <p className="lp-eyebrow">{eyebrow}</p>
      <h2 id="resume-heading">{title}</h2>
      {nextTitle && <p className="lp-hero-next"><span>{nextLabel}</span>{nextTitle}</p>}
      <div className="lp-hero-progress">
        <div><strong>{percent}% complete</strong><span>{done} of {plural(total, unit)}</span></div>
        <progress value={done} max={Math.max(total, 1)} aria-label={`${title}: ${percent}% complete`} />
      </div>
      <div className="lp-hero-actions">
        <Link className="lp-button lp-button-lg" to={to}>{done ? 'Continue learning' : 'Start learning'} <PortalIcon name="arrow" /></Link>
        <Link className="lp-button lp-secondary" to="/lms/my-learning">All my courses</Link>
      </div>
    </div>
  </section>
}

function SeriesResume({ slug, eyebrow }: { slug: string; eyebrow: string }) {
  const series = usePortalData<Series>(`/learning/courses/${slug}/videos/`)
  if (!series.data) return <section className="lp-hero lp-hero-loading" aria-busy="true"><RequestStatus {...series} /></section>
  const { videos, progress, course } = series.data
  const next = videos.find(video => video.unlocked && !video.completed) ?? videos[videos.length - 1]
  return <ResumeCard title={course.title} eyebrow={eyebrow} to={`/lms/videos/${slug}`}
    nextLabel={progress.completed === progress.total && progress.total ? 'Watch again' : `Episode ${next?.number ?? 1}`}
    nextTitle={next ? `${next.title} · ${clock(next.duration_seconds)}` : undefined}
    done={progress.completed} total={progress.total} unit="video" image={next?.youtube_id ? thumbnail(next.youtube_id) : undefined} />
}

function NoCourseYet() {
  return <section className="lp-hero lp-hero-empty" aria-labelledby="resume-heading">
    <span className="lp-empty-icon"><PortalIcon name="compass" /></span>
    <div className="lp-hero-body">
      <p className="lp-eyebrow">Start here</p>
      <h2 id="resume-heading">Choose your first course</h2>
      <p className="lp-muted">Browse AI, Python and full stack courses. Your progress will appear here as soon as you start.</p>
      <div className="lp-hero-actions"><Link className="lp-button lp-button-lg" to="/lms/catalog">Explore courses <PortalIcon name="arrow" /></Link></div>
    </div>
  </section>
}

function Stat({ icon, value, label, tone }: { icon: IconName; value?: string | number; label: string; tone: string }) {
  return <div className={`lp-stat-tile ${tone}`}>
    <span className="lp-stat-icon"><PortalIcon name={icon} /></span>
    <dd>{value ?? '—'}</dd>
    <dt>{label}</dt>
  </div>
}

export function DashboardHome({ user, dashboard }: { user: User; dashboard: ReturnType<typeof usePortalData<Dashboard>> }) {
  const learning = usePortalData<Page<Enrollment>>('/lms/v1/my-learning/')
  const catalog = usePortalData<CatalogCourse[]>('/learning/courses/?student=1')
  const enrollments = learning.data?.results ?? []
  const data = dashboard.data
  const current = learning.data ? currentEnrollment(enrollments, data) : undefined
  const freeSeries = !current ? catalog.data?.find(course => course.video_count > 0 && courseStudyLink(course)) : undefined
  const activeLesson = data?.continue.find(item => item.course_slug === current?.learning_course_slug)
  const hours = data?.watched_seconds !== undefined ? (data.watched_seconds / 3600).toFixed(data.watched_seconds < 36000 ? 1 : 0) : undefined
  const explore = (catalog.data ?? []).filter(course => course.slug !== current?.learning_course_slug && course.slug !== freeSeries?.slug).slice(0, 4)

  let resume
  if (!learning.data || !catalog.data) resume = <section className="lp-hero lp-hero-loading" aria-busy="true"><RequestStatus {...(learning.error ? learning : catalog)} /></section>
  else if (current?.video_series?.published_videos) resume = <SeriesResume slug={current.learning_course_slug!} eyebrow="Continue learning" />
  else if (current) {
    const { done, total } = enrollmentProgress(current)
    resume = <ResumeCard title={current.course_title} eyebrow="Continue learning" to={enrollmentStudyLink(current) ?? '/lms/my-learning'}
      nextLabel={activeLesson ? 'Next up' : 'Start with'} nextTitle={activeLesson?.title} done={done} total={total} unit="lesson" />
  } else if (freeSeries) resume = <SeriesResume slug={freeSeries.slug} eyebrow="Free course" />
  else resume = <NoCourseYet />

  return <main className="lp-dash">
    <header className="lp-dash-head">
      <div>
        <p className="lp-eyebrow">{today.format(data ? new Date(data.today) : new Date())}</p>
        <h1>Welcome back{user.first_name ? `, ${user.first_name}` : ''}</h1>
        <p className="lp-muted">Pick up where you left off and keep your streak going.</p>
      </div>
      <Link className="lp-button lp-secondary" to="/lms/catalog"><PortalIcon name="compass" /> Explore courses</Link>
    </header>

    {resume}

    <dl className="lp-stat-row" aria-label="Learning overview">
      <Stat icon="book" tone="blue" value={learning.data?.count} label="Enrolled courses" />
      <Stat icon="award" tone="green" value={data?.completed_courses} label="Completed courses" />
      <Stat icon="clock" tone="navy" value={hours !== undefined ? `${hours} h` : undefined} label="Video learning time" />
      <Stat icon="flame" tone="amber" value={data ? plural(data.streak.current, 'day') : undefined} label="Learning streak" />
    </dl>

    <AnalyticsPreview />

    {data && <div className="lp-dash-secondary">
      <WeeklyGoal key={data.goal.days_per_week} goal={data.goal} streak={data.streak} onSaved={dashboard.retry} />
      <UpcomingWork data={data} />
      {data.certificates > 0 && <section className="lp-card lp-achievement" aria-labelledby="achievement-heading">
        <div className="lp-card-head"><h2 id="achievement-heading"><PortalIcon name="award" /> Achievements</h2></div>
        <p><strong>{plural(data.certificates, 'certificate')}</strong> earned</p>
        <Link className="lp-text-button" to="/lms/certificates">View certificates <PortalIcon name="arrow" /></Link>
      </section>}
    </div>}

    {explore.length > 0 && <section className="lp-dash-section" aria-labelledby="explore-heading">
      <div className="lp-section-head">
        <div><h2 id="explore-heading">Explore learning paths</h2><p className="lp-muted">Structured courses from beginner to job-ready.</p></div>
        <Link className="lp-text-button" to="/lms/catalog">View all <PortalIcon name="arrow" /></Link>
      </div>
      <div className="lp-course-grid">{explore.map(course => {
        const to = courseStudyLink(course) || (course.commerce_course_slug ? `/lms/enroll/${course.commerce_course_slug}` : `/lms/learn/${course.slug}/`)
        const content = course.video_count ? plural(course.video_count, 'video') : course.published_count ? plural(course.published_count, 'lesson') : 'Curriculum preview'
        return <Link key={course.slug} className="lp-course-card" to={to}>
          <CourseArtwork icon={categoryIcon(course.category)} eyebrow={course.category} badge={course.level} image={course.cover_url || courseImage(course.slug, course.title, course.category)} />
          <span className="lp-course-meta">Learning path</span>
          <strong>{course.title}</strong>
          <span className="lp-course-facts">{course.effort_hours ? `${course.effort_hours} h · ` : ''}{content}</span>
          <span className="lp-course-cta">{course.video_count ? 'Watch course' : 'Explore path'} <PortalIcon name="arrow" /></span>
        </Link>
      })}</div>
    </section>}
  </main>
}
