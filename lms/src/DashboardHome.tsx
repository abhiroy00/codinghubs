import { Link } from 'react-router-dom'
import type { User } from '../../frontend/src/lib/types'
import type { CatalogCourse, Enrollment, Page } from './StudentPortal'
import { courseStudyLink, enrollmentStudyLink } from './course-links'
import { plural, RecentActivity, UpcomingWork, WeeklyGoal, type Dashboard } from './Dashboard'
import { clock, type Series } from './VideoSeries'
import { PortalIcon, type IconName } from './portal-visuals'
import { RequestStatus, usePortalData } from './portal-data'
import { LearningActivityHeatmap } from './LearningAnalytics'
import { enrollmentProgress } from './course-progress'

const today = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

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
    ?? ready.find(entry => { const { done, total, started } = enrollmentProgress(entry); return started && done < total })
    ?? ready.find(entry => { const { done, total } = enrollmentProgress(entry); return done < total })
    ?? ready[0]
}

function ResumeCard({ title, eyebrow, nextLabel, nextTitle, done, total, percent: progressPercent, started, unit, to, image }: {
  title: string; eyebrow: string; nextLabel: string; nextTitle?: string; done: number; total: number; percent?: number; started?: boolean; unit: string; to: string; image?: string
}) {
  const percent = progressPercent ?? (total ? Math.round(done / total * 100) : 0)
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
        <progress value={percent} max={100} aria-label={`${title}: ${percent}% complete`} />
      </div>
      <div className="lp-hero-actions">
        <Link className="lp-button lp-button-lg" to={to}>{started ?? done > 0 ? 'Continue learning' : 'Start learning'} <PortalIcon name="arrow" /></Link>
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
  const watchedSeconds = videos.reduce((sum, video) => sum + video.watched_seconds, 0)
  const durationSeconds = videos.reduce((sum, video) => sum + video.duration_seconds, 0)
  const watchedPercent = durationSeconds ? Math.round(watchedSeconds / durationSeconds * 100) : 0
  return <ResumeCard title={course.title} eyebrow={eyebrow} to={`/lms/videos/${slug}`}
    nextLabel={progress.completed === progress.total && progress.total ? 'Watch again' : `Episode ${next?.number ?? 1}`}
    nextTitle={next ? `${next.title} · ${clock(next.duration_seconds)}` : undefined}
    done={progress.completed} total={progress.total} percent={watchedPercent} started={watchedSeconds > 0} unit="video" image={next?.youtube_id ? thumbnail(next.youtube_id) : undefined} />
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
  const hours = data?.study_seconds !== undefined ? (data.study_seconds / 3600).toFixed(data.study_seconds < 36000 ? 1 : 0) : undefined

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

    <div className="lp-dash-focus">
      {resume}
      {data && <WeeklyGoal goal={data.goal} streak={data.streak} onSaved={dashboard.retry} />}
    </div>

    <dl className="lp-stat-row" aria-label="Learning overview">
      <Stat icon="book" tone="blue" value={learning.data?.count} label="Enrolled courses" />
      <Stat icon="award" tone="green" value={data?.completed_courses} label="Completed courses" />
      <Stat icon="clock" tone="navy" value={hours !== undefined ? `${hours} h` : undefined} label="Study time" />
      <Stat icon="flame" tone="amber" value={data ? plural(data.streak.current, 'day') : undefined} label="Learning streak" />
    </dl>

    <LearningActivityHeatmap />

    {learning.data && <section className="lp-card lp-course-progress-list" aria-labelledby="dashboard-courses-heading">
      <div className="lp-card-head"><div><h2 id="dashboard-courses-heading">Your courses</h2><p className="lp-muted">Progress across your enrolled learning paths</p></div><Link className="lp-text-button" to="/lms/my-learning">All courses <PortalIcon name="arrow" /></Link></div>
      {enrollments.length ? <ul>{enrollments.map(entry => { const progress = enrollmentProgress(entry); return <li key={entry.enrollment_id}><div><strong>{entry.course_title}</strong><span>{progress.done}/{progress.total} items · {progress.total ? Math.round(progress.done / progress.total * 100) : 0}%</span></div><progress value={progress.total ? progress.done / progress.total * 100 : 0} max="100" aria-label={`${entry.course_title} progress`} /></li> })}</ul> : <p className="lp-muted">You are not enrolled in any courses yet.</p>}
    </section>}

    {data && <section className="lp-card lp-today-learning" aria-labelledby="today-learning-heading"><div className="lp-card-head"><div><h2 id="today-learning-heading">Today's learning</h2><p className="lp-muted">Activity recorded for {data.today}</p></div><Link className="lp-text-button" to="/lms/analytics">Details <PortalIcon name="arrow" /></Link></div><div className="lp-today-grid"><span><strong>{Math.floor((data.today_activity?.study_seconds ?? 0) / 60)}m {(data.today_activity?.study_seconds ?? 0) % 60}s</strong>Study time</span><span><strong>{data.today_activity?.lessons_completed ?? 0}</strong>Lessons completed</span><span><strong>{data.today_activity?.quiz_attempts ?? 0}</strong>Quiz attempts</span><span><strong>{data.today_activity?.actions ?? 0}</strong>Learning actions</span></div></section>}

    {data && <div className="lp-dash-secondary">
      <UpcomingWork data={data} />
      <RecentActivity data={data} />
      {data.certificates > 0 && <section className="lp-card lp-achievement" aria-labelledby="achievement-heading">
        <div className="lp-card-head"><h2 id="achievement-heading"><PortalIcon name="award" /> Achievements</h2></div>
        <p><strong>{plural(data.certificates, 'certificate')}</strong> earned</p>
        <Link className="lp-text-button" to="/lms/certificates">View certificates <PortalIcon name="arrow" /></Link>
      </section>}
    </div>}

  </main>
}
