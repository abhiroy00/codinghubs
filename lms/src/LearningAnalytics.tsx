import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { PortalIcon } from './portal-visuals'
import { RequestStatus, usePortalData } from './portal-data'

interface ActivityBucket {
  start: string
  label: string
  study_seconds: number
  lessons_completed: number
  quiz_attempts: number
}

export interface StudentAnalytics {
  overview: {
    total_study_seconds: number
    lessons_completed: number
    total_lessons: number
    overall_progress: number
    quiz_average: number | null
    quiz_highest: number | null
    quiz_attempts: number
    active_courses: number
    active_days: number
    consistency_percent: number
    current_streak: number
  }
  activity: ActivityBucket[]
  courses: { slug: string | null; title: string; completed_lessons: number; total_lessons: number; progress_percent: number; last_activity: string | null }[]
}

function dateInput(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

function defaultDates() {
  const end = new Date()
  const start = new Date(end)
  start.setDate(start.getDate() - 29)
  return { from: dateInput(start), to: dateInput(end) }
}

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

function dateLabel(value: string | null) {
  if (!value) return 'No recorded activity'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value))
}

function useRefreshingAnalytics(path: string) {
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') setRefresh(value => value + 1)
    }
    const timer = window.setInterval(refreshWhenVisible, 60_000)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])
  const result = usePortalData<StudentAnalytics>(`${path}${path.includes('?') ? '&' : '?'}refresh=${refresh}`)
  // A reply that is not an analytics report (a proxy or error body) shows the retry state instead of crashing the page.
  const report = result.data
  if (report && !(typeof report === 'object' && report.overview && Array.isArray(report.courses) && Array.isArray(report.activity))) {
    return { ...result, data: undefined, error: true }
  }
  return result
}

function ActivityChart({ rows }: { rows: ActivityBucket[] }) {
  const width = 840
  const height = 300
  const left = 116
  const right = 18
  const top = 18
  const rowHeight = 78
  const plotWidth = width - left - right
  const metrics = [
    { key: 'study_seconds', label: 'Study hours', color: '#2563EB', value: (row: ActivityBucket) => Math.round(row.study_seconds / 36) / 100 },
    { key: 'lessons_completed', label: 'Lessons completed', color: '#12804A', value: (row: ActivityBucket) => row.lessons_completed },
    { key: 'quiz_attempts', label: 'Quiz attempts', color: '#C27A00', value: (row: ActivityBucket) => row.quiz_attempts },
  ] as const
  const labelStep = Math.max(1, Math.ceil(rows.length / 7))
  return <svg className="lp-analytics-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Study time, lesson completions, and quiz attempts over the selected date range" preserveAspectRatio="none">
    <title>Learning activity</title>
    <desc>Three separate trend lines show verified video study minutes, completed lessons, and quiz attempts.</desc>
    {metrics.map((metric, metricIndex) => {
      const values = rows.map(metric.value)
      const max = Math.max(...values, 1)
      const points = values.map((value, index) => {
        const x = left + (rows.length <= 1 ? plotWidth / 2 : index * plotWidth / (rows.length - 1))
        const y = top + metricIndex * rowHeight + rowHeight - 20 - (value / max) * (rowHeight - 35)
        return { x, y, value, row: rows[index] }
      })
      return <g key={metric.key}>
        <text x="4" y={top + metricIndex * rowHeight + 20} className="lp-chart-label">{metric.label}</text>
        <line x1={left} y1={top + metricIndex * rowHeight + rowHeight - 18} x2={width - right} y2={top + metricIndex * rowHeight + rowHeight - 18} className="lp-chart-grid" />
        <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke={metric.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {points.map(point => <circle key={point.row.start} cx={point.x} cy={point.y} r="3.5" fill={metric.color}>
          <title>{point.row.label}: {point.value} {metric.key === 'study_seconds' ? 'hours' : metric.key === 'quiz_attempts' ? 'attempts' : 'lessons'}</title>
        </circle>)}
      </g>
    })}
    {rows.map((row, index) => index % labelStep === 0 || index === rows.length - 1 ? <text key={row.start} x={left + (rows.length <= 1 ? plotWidth / 2 : index * plotWidth / (rows.length - 1))} y={height - 5} textAnchor="middle" className="lp-chart-date">{row.label}</text> : null)}
  </svg>
}

export function AnalyticsPreview() {
  const [days, setDays] = useState(30)
  const [downloadError, setDownloadError] = useState('')
  const range = defaultDates()
  const from = new Date(`${range.to}T12:00:00`)
  from.setDate(from.getDate() - days + 1)
  const interval = days === 7 ? 'day' : 'week'
  const path = `/learning/analytics/?from=${dateInput(from)}&to=${range.to}&interval=${interval}`
  const analytics = useRefreshingAnalytics(path)
  const data = analytics.data
  const overview = data?.overview
  const featuredCourse = data?.courses.find(course => course.progress_percent < 100) ?? data?.courses[0]

  async function downloadReport() {
    setDownloadError('')
    try {
      const response = await api.get('/learning/analytics/', {
        params: { from: dateInput(from), to: range.to, interval, download: 'csv' },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = 'student-progress-report.csv'
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setDownloadError('The report could not be downloaded. Try again.')
    }
  }

  return <section className="lp-card lp-analytics-preview" aria-labelledby="analytics-preview-title">
    <div className="lp-analytics-preview-head">
      <div className="lp-analytics-preview-copy">
        <span className="lp-analytics-kicker"><PortalIcon name="chart" /> YOUR LEARNING PULSE</span>
        <h2 id="analytics-preview-title">Progress that keeps you moving</h2>
        <p>See your study rhythm, course progress, and quiz performance at a glance.</p>
      </div>
      <button className="lp-analytics-report-link" type="button" onClick={() => void downloadReport()} disabled={!data}>Download report <PortalIcon name="arrow" /></button>
    </div>

    {downloadError && <p role="alert" className="lp-error-text">{downloadError}</p>}

    <div className="lp-analytics-preview-toolbar">
      <div className="lp-analytics-range-tabs" role="group" aria-label="Analytics date range">
        {[7, 30, 90].map(option => <button key={option} type="button" aria-pressed={days === option} onClick={() => setDays(option)}>{option} days</button>)}
      </div>
      <span className="lp-analytics-range-caption">{days === 7 ? 'This week' : `Last ${days} days`}</span>
    </div>

    <RequestStatus {...analytics} />
    {data && overview && <>
      <div className="lp-analytics-preview-grid">
        <article className="lp-analytics-highlight lp-highlight-blue">
          <span className="lp-analytics-highlight-icon"><PortalIcon name="clock" /></span>
          <div><small>Study time</small><strong>{duration(overview.total_study_seconds)}</strong><span>verified video learning</span></div>
        </article>
        <article className="lp-analytics-highlight lp-highlight-green">
          <span className="lp-analytics-highlight-icon"><PortalIcon name="book" /></span>
          <div><small>Lessons completed</small><strong>{overview.lessons_completed}<i> / {overview.total_lessons}</i></strong><span>{overview.overall_progress}% overall progress</span></div>
        </article>
        <article className="lp-analytics-highlight lp-highlight-amber">
          <span className="lp-analytics-highlight-icon"><PortalIcon name="chart" /></span>
          <div><small>Quiz average</small><strong>{overview.quiz_average === null ? '—' : `${overview.quiz_average}%`}</strong><span>{overview.quiz_attempts} attempts in this period</span></div>
        </article>
        <article className="lp-analytics-highlight lp-highlight-violet">
          <span className="lp-analytics-highlight-icon"><PortalIcon name="flame" /></span>
          <div><small>Learning streak</small><strong>{overview.current_streak}<i> days</i></strong><span>{overview.active_days} active days · {overview.consistency_percent}% consistency</span></div>
        </article>
      </div>

      <div className="lp-analytics-preview-lower">
        <section className="lp-analytics-preview-chart" aria-labelledby="dashboard-activity-heading">
          <div className="lp-analytics-mini-heading"><div><h3 id="dashboard-activity-heading">Your activity</h3><p>Study time, lesson completions, and quiz attempts</p></div><span>{interval === 'day' ? 'Daily' : 'Weekly'}</span></div>
          {data.activity.length ? <>
            <div className="lp-analytics-legend"><span><i className="study" /> Study time</span><span><i className="lessons" /> Lessons</span><span><i className="quizzes" /> Quizzes</span></div>
            <ActivityChart rows={data.activity} />
          </> : <p className="lp-empty-line">Your learning activity will appear here.</p>}
        </section>
        <section className="lp-analytics-course-peek" aria-labelledby="dashboard-course-heading">
          <div className="lp-analytics-mini-heading"><div><h3 id="dashboard-course-heading">Course progress</h3><p>{overview.active_courses} active {overview.active_courses === 1 ? 'course' : 'courses'}</p></div><Link to="/lms/my-learning" aria-label="View all courses"><PortalIcon name="arrow" /></Link></div>
          {data.courses.length ? <ul>{data.courses.slice(0, 3).map(course => <li key={course.slug ?? course.title}>
            <div className="lp-analytics-course-title"><strong>{course.title}</strong><span>{course.progress_percent}%</span></div>
            <progress value={course.progress_percent} max="100" aria-label={`${course.title}: ${course.progress_percent}% complete`} />
            <small>{course.completed_lessons} of {course.total_lessons} lessons · {dateLabel(course.last_activity)}</small>
          </li>)}</ul> : <p className="lp-empty-line">Start a course to see your progress.</p>}
          {featuredCourse && <p className="lp-analytics-nudge"><span><PortalIcon name="target" /></span><span><strong>Keep your momentum</strong><small>{featuredCourse.progress_percent === 100 ? 'Great work completing your courses!' : `${featuredCourse.title} is ready for your next session.`}</small></span></p>}
        </section>
      </div>
    </>}
  </section>
}
