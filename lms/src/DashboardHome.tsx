import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { User } from '../../frontend/src/lib/types'
import type { Course } from '../../frontend/src/lib/types'
import type { CatalogCourse, Enrollment, Page } from './StudentPortal'
import { courseStudyLink, enrollmentStudyLink } from './course-links'
import type { Dashboard } from './Dashboard'
import { clock, Player, useSeriesPlayback, type Series } from './VideoSeries'
import { LearnerAvatar, PortalIcon, type IconName } from './portal-visuals'
import { RequestStatus, usePortalData } from './portal-data'

const paths: { slug: string; title: string; icon: IconName; to?: string }[] = [
  { slug: 'python', title: 'Python Development', icon: 'code' },
  { slug: 'web-development', title: 'Full Stack Development', icon: 'layers' },
  { slug: 'ai-engineering', title: 'AI Engineering', icon: 'chip' },
  { slug: 'java-full-stack-developer-gen-ai', title: 'Java Development', icon: 'code', to: '/lms/courses/java-full-stack-developer-gen-ai/' },
]

const recommended = ['mern-stack', 'generative-ai', 'python-full-stack', 'ai-integrated-full-stack']

function LessonPreview({ slug }: { slug: string }) {
  const series = usePortalData<Series>(`/learning/courses/${slug}/videos/`)
  const data = series.data
  if (!data) return <aside className="lp-preview"><RequestStatus {...series} /></aside>
  if (!data.videos.length) return <SchoolPreview />
  return <DashboardPlaylist initial={data} slug={slug} />
}

function VideoPoster({ title, label, onPlay }: { title: string; label: string; onPlay: () => void }) {
  return <button type="button" className="lp-preview-poster" onClick={onPlay} aria-label={`Play ${title}`}>
    <img src="/assets/lms-video-instructor.webp" alt="" />
    <span className="lp-thumbnail-brand"><PortalIcon name="cap" /><span>Coding Hub<small>School of AI</small></span></span>
    <span className="lp-thumbnail-copy"><small>{label}</small><strong>{title}</strong></span>
    <span className="lp-play-icon"><PortalIcon name="play" /></span>
  </button>
}

function DashboardPlaylist({ initial, slug }: { initial: Series; slug: string }) {
  const { series, current, select, report, error } = useSeriesPlayback(initial)
  const [playing, setPlaying] = useState(false)
  const percent = series.progress.total ? Math.round(series.progress.completed / series.progress.total * 100) : 0
  return <aside className="lp-preview" aria-labelledby="lp-preview-heading">
    {current?.youtube_id ? (playing ? <Player key={current.id} video={current} autoPlay onReport={(seconds, ended) => report(current, seconds, ended)} />
      : <VideoPoster title={current.title} label={`Episode ${current.number}`} onPlay={() => setPlaying(true)} />) : <p className="lp-preview-unavailable">This video is currently unavailable.</p>}
    <div className="lp-preview-body">
      <h2 id="lp-preview-heading">{series.course.title}</h2>
      <p>{series.progress.total} lessons · {clock(series.videos.reduce((sum, video) => sum + video.duration_seconds, 0))} total runtime</p>
      <div className="lp-progress-row"><progress aria-label="Video series progress" value={percent} max={100} /><span>{percent}% complete</span></div>
      {error && <p role="alert">{error}</p>}
      <ol className="lp-episodes">{series.videos.slice(0, 5).map(video => <li key={video.id} className={video.id === current?.id ? 'lp-current-episode' : undefined}>
        <button type="button" disabled={!video.unlocked} aria-current={video.id === current?.id ? 'true' : undefined}
          onClick={() => { select(video.id); setPlaying(true) }}>
          <PortalIcon name={video.completed ? 'check' : video.unlocked ? 'play' : 'lock'} />Episode {video.number}: {video.title}
          <span>{clock(video.duration_seconds)}</span><PortalIcon name={video.completed ? 'check' : video.unlocked ? 'circle' : 'lock'} />
        </button>
      </li>)}</ol>
      {series.course.summary && <p className="lp-series-credit">{series.course.summary}</p>}
      <Link className="lp-card-link" to={`/lms/videos/${slug}`}>View full playlist <PortalIcon name="arrow" /></Link>
    </div>
  </aside>
}

function SchoolPreview() {
  const [playing, setPlaying] = useState(false)
  return <aside className="lp-preview" aria-labelledby="lp-preview-heading">
    {playing ? <video className="lp-preview-video" autoPlay controls playsInline aria-label="Coding practice preview">
      <source src="/assets/hero/video/team-coding-review-540p.mp4" type="video/mp4" />
    </video> : <VideoPoster title="Learn to Code" label="Coding Hub Preview" onPlay={() => setPlaying(true)} />}
    <div className="lp-preview-body">
      <h2 id="lp-preview-heading">Start learning with Coding Hub</h2>
      <p>Open My Learning for your lessons and progress.</p>
      <ul className="lp-episodes">
        <li className="lp-current-episode"><Link to="/lms/my-learning"><PortalIcon name="layers" />My Learning</Link></li>
        {paths.map(path => <li key={path.slug}><Link to={path.to ?? `/lms/learn/${path.slug}/`}><PortalIcon name={path.icon} />{path.title}</Link></li>)}
      </ul>
    </div>
  </aside>
}

export function DashboardHome({ user, dashboard }: { user: User; dashboard: ReturnType<typeof usePortalData<Dashboard>> }) {
  const learning = usePortalData<Page<Enrollment>>('/lms/v1/my-learning/')
  const catalog = usePortalData<CatalogCourse[]>('/learning/courses/?student=1')
  const commerce = usePortalData<Page<Course> | Course[]>('/courses/')
  const enrollments = learning.data?.results ?? []
  const activeLesson = dashboard.data?.continue.find(item => item.course_slug)
  const series = enrollments.find(entry => entry.availability === 'ready' && entry.learning_course_slug && entry.video_series?.published_videos)
  const seriesSlug = series?.learning_course_slug ?? catalog.data?.find(course => course.video_count && courseStudyLink(course))?.slug
  const resumeLink = activeLesson ? `/lms/learn/${activeLesson.course_slug}/${activeLesson.slug}/`
    : enrollments.map(enrollmentStudyLink).find(Boolean) ?? (seriesSlug ? `/lms/videos/${seriesSlug}` : '/lms/catalog')
  const courses = Array.isArray(commerce.data) ? commerce.data : commerce.data?.results ?? []
  const featured = [...courses].sort((a, b) => {
    const priority = (slug: string) => (recommended.indexOf(slug) + 1 || recommended.length + 1)
    return priority(a.slug) - priority(b.slug)
  }).slice(0, 4)
  const stats: { icon: IconName; value: number | string | undefined; label: string }[] = [
    { icon: 'play', value: learning.data?.count, label: 'Courses enrolled' },
    { icon: 'check', value: dashboard.data?.completed_courses, label: 'Courses completed' },
    { icon: 'clock', value: dashboard.data?.watched_seconds !== undefined ? `${Number((dashboard.data.watched_seconds / 3600).toFixed(2))} hrs` : undefined, label: 'Video learning time' },
    { icon: 'flame', value: dashboard.data && `${dashboard.data.streak.current} days`, label: 'Learning streak' },
  ]

  return <main className="lp-home">
    <div className="lp-home-content">
      <div className="lp-greeting">
        <LearnerAvatar user={user} />
        <div><h1>Welcome back{user.first_name ? `, ${user.first_name}` : ''}!</h1>
          <p>Continue your learning and build your AI career.</p></div>
      </div>
      {(dashboard.error || learning.error) && <RequestStatus {...(dashboard.error ? dashboard : learning)} />}
      <dl className="lp-metrics">{stats.map(stat => <div key={stat.icon}>
        <dt><span className="lp-metric-icon"><PortalIcon name={stat.icon} /></span>{stat.label}</dt>
        <dd>{stat.value ?? '—'}</dd>
      </div>)}</dl>

      <section className="lp-hero" aria-labelledby="lp-hero-heading">
        <div className="lp-hero-copy">
          <h2 id="lp-hero-heading">Become an <strong>AI Engineer</strong></h2>
          <p>Learn Full Stack, Python, GenAI, and Build Real-World Projects.</p>
          <Link className="lp-yellow" to={resumeLink}>Continue Learning <PortalIcon name="arrow" /></Link>
        </div>
        <div className="lp-hero-art" aria-hidden="true">
          <img src="/assets/lms-ai-engineer.webp" alt="" width="750" height="500" />
          <span><PortalIcon name="code" /></span>
        </div>
      </section>

      <section className="lp-home-section" aria-labelledby="lp-path-heading">
        <div className="lp-section-heading"><div><h2 id="lp-path-heading">Learning Paths</h2><p>Structured courses to take you from beginner to job-ready.</p></div>
          <Link className="lp-card-link" to="/lms/catalog">View all <PortalIcon name="arrow" /></Link></div>
        <div className="lp-home-cards">{paths.map(path => {
          const course = catalog.data?.find(item => item.slug === path.slug)
          const enrollment = enrollments.find(entry => entry.learning_course_slug === path.slug || entry.course_slug === path.slug)
          const total = (enrollment?.progress?.published_lessons ?? 0) + (enrollment?.video_series?.published_videos ?? 0)
          const complete = (enrollment?.progress?.completed_lessons ?? 0) + (enrollment?.video_series?.completed_videos ?? 0)
          const percent = total ? Math.round(complete / total * 100) : 0
          const destination = (enrollment && enrollmentStudyLink(enrollment)) ||
            (course && (courseStudyLink(course) || (course.commerce_course_slug && `/lms/enroll/${course.commerce_course_slug}`))) ||
            path.to || `/lms/learn/${path.slug}/`
          return <Link key={path.slug} className="lp-path-card" to={destination}>
            <PortalIcon name={path.icon} /><h3>{path.title}</h3>
            <p>{course?.effort_hours ? `${course.effort_hours} hrs · ${course.level}` : 'View learning path'}</p>
            <div className="lp-progress-row"><progress value={percent} max={100} aria-label={`${path.title} progress`} /><span>{percent}%</span></div>
          </Link>
        })}</div>
      </section>

      <section className="lp-home-section" aria-labelledby="lp-courses-heading">
        <div className="lp-section-heading"><h2 id="lp-courses-heading">Popular Courses</h2>
          <Link className="lp-card-link" to="/lms/courses/">View all <PortalIcon name="arrow" /></Link></div>
        <RequestStatus {...commerce} />
        {featured.length ? <div className="lp-home-cards">{featured.map((course, index) => {
          const enrollment = enrollments.find(entry => entry.course_slug === course.slug)
          const learningCourse = catalog.data?.find(entry => entry.commerce_course_slug === course.slug)
          const study = (enrollment && enrollmentStudyLink(enrollment)) || (learningCourse && courseStudyLink(learningCourse))
          return <article key={course.slug} className="lp-featured-card">
            <PortalIcon name={paths[index].icon} />
            <h3><Link to={study || `/lms/courses/${course.slug}/`}>{course.name}</Link></h3>
            <p>{course.duration_display || course.category_name}</p>
            <Link className="lp-enroll" to={study || `/lms/enroll/${course.slug}`} aria-label={`${study ? 'Open' : 'Enroll in'} ${course.name}`}>
              {study ? 'Open course' : 'Enroll'}
            </Link>
          </article>
        })}</div> : commerce.data && <p><Link to="/lms/courses/">Browse available programs</Link></p>}
      </section>
    </div>
    {seriesSlug ? <LessonPreview key={seriesSlug} slug={seriesSlug} /> : <SchoolPreview />}
  </main>
}
