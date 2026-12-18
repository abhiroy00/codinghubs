import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { PortalIcon } from './portal-visuals'
import { RequestStatus, usePortalData } from './portal-data'

interface ActivityBucket {
  start: string
  end?: string
  label: string
  study_seconds: number
  lessons_completed: number
  quiz_attempts: number
  activity_events?: number
  average_score?: number | null
}

export interface StudentAnalytics {
  range?: { from: string; to: string; interval: 'day' | 'week' | 'month' }
  overview: {
    total_study_seconds: number
    range_study_seconds?: number
    lessons_completed: number
    range_lessons_completed?: number
    total_lessons: number
    overall_progress: number
    quiz_average: number | null
    quiz_highest: number | null
    quiz_attempts: number
    active_courses: number
    active_days: number
    consistency_percent: number
    current_streak: number
    longest_streak?: number
    certificates?: number
  }
  activity: ActivityBucket[]
  courses: { slug: string | null; title: string; completed_lessons: number; total_lessons: number; progress_percent: number; last_activity: string | null }[]
  assessment_history?: { id: number; score: number; question_count: number; correct_count: number; lesson_title: string; course_title: string; created_at: string }[]
  weak_topics?: { slug: string; title: string; course_slug: string; attempts: number; average_score: number; highest_score: number }[]
  insights?: string[]
  tracking_note?: string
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
  if (!seconds) return '0m'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  if (hours) return `${hours}h ${minutes}m`
  if (minutes) return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`
  return `${remainder}s`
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

function heatmapRange(months: number) {
  const end = new Date()
  const to = dateInput(end)
  const firstMonday = new Date(`${to}T12:00:00`)
  const weekCount = months === 3 ? 13 : months === 6 ? 26 : 52
  firstMonday.setDate(firstMonday.getDate() - ((firstMonday.getDay() + 6) % 7) - (weekCount - 1) * 7)
  return { from: dateInput(firstMonday), to }
}

function studyDuration(seconds: number) {
  if (!seconds) return '0 min'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  if (hours) return `${hours}h ${minutes}m`
  if (minutes) return remainder ? `${minutes}m ${remainder}s` : `${minutes} min`
  return `${remainder}s`
}

function contributionLevel(row?: ActivityBucket) {
  if (!row) return 0
  const events = Math.max(row.activity_events ?? 0, row.quiz_attempts + row.lessons_completed)
  const score = Math.max(events, Math.floor(row.study_seconds / (15 * 60)))
  return score >= 8 ? 4 : score >= 4 ? 3 : score >= 2 ? 2 : score > 0 ? 1 : 0
}

export function LearningActivityHeatmap() {
  const [months, setMonths] = useState<3 | 6 | 12>(12)
  const range = heatmapRange(months)
  const path = `/learning/analytics/?from=${range.from}&to=${range.to}&interval=day`
  const analytics = useRefreshingAnalytics(path)
  const data = analytics.data
  const byDay = new Map((data?.activity ?? []).map(row => [row.start.slice(0, 10), row]))
  const today = new Date(`${range.to}T12:00:00`)
  const start = new Date(`${range.from}T12:00:00`)
  const weekdayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const weeks = Array.from({ length: months === 3 ? 13 : months === 6 ? 26 : 52 }, (_, weekIndex) => {
    const sunday = new Date(start)
    sunday.setDate(start.getDate() + weekIndex * 7)
    const days = Array.from({ length: 7 }, (_, dayIndex) => {
      const date = new Date(sunday)
      date.setDate(sunday.getDate() + dayIndex)
      const key = dateInput(date)
      const row = byDay.get(key)
      const active = date <= today && Boolean(row && (row.study_seconds || row.lessons_completed || row.quiz_attempts || row.activity_events))
      return { key, date, row, active, level: active ? contributionLevel(row) : 0, future: date > today }
    })
    const monthStart = days.find(day => day.date.getDate() === 1)
    const monthLabel = monthStart
      ? new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(monthStart.date)
      : weekIndex === 0 ? new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(sunday) : ''
    return { sunday, days, monthLabel }
  })
  const cells = weeks.flatMap(week => week.days).filter(day => !day.future)
  const activeDays = cells.filter(day => day.active).length
  const studySeconds = cells.reduce((sum, day) => sum + (day.row?.study_seconds ?? 0), 0)
  const lessons = cells.reduce((sum, day) => sum + (day.row?.lessons_completed ?? 0), 0)
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const activeThisWeek = cells.filter(day => day.date >= monday && day.date <= today && day.active).length
  const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const selected = cells.find(day => day.key === (selectedDate ?? range.to))

  return <section className="lp-card lp-learning-activity" aria-labelledby="learning-activity-title">
    <div className="lp-learning-activity-heading"><div><h2 id="learning-activity-title">Learning activity</h2><p>Your learning rhythm</p></div><div className="lp-heatmap-actions"><div className="lp-heatmap-period" role="group" aria-label="Heatmap date range">{([3, 6, 12] as const).map(period => <button type="button" key={period} aria-pressed={months === period} onClick={() => { setMonths(period); setSelectedDate(null) }}>{period} months</button>)}</div><Link to="/lms/analytics" className="lp-analytics-report-link">Full Progress <PortalIcon name="arrow" /></Link></div></div>
    <div className="lp-learning-activity-summary" aria-label="Learning activity summary">
      <div><strong>{data ? activeDays : '—'}</strong><span>Active days</span></div>
      <div><strong>{data ? `${(studySeconds / 3600).toFixed(studySeconds >= 36000 ? 0 : 1)} h` : '—'}</strong><span>Study hours</span></div>
      <div><strong>{data ? lessons : '—'}</strong><span>Lessons completed</span></div>
      <div><strong>{data ? <>{activeThisWeek}<small> / 7</small></> : '—'}</strong><span>This week</span></div>
    </div>
    <div className="lp-heatmap-scroll" aria-busy={analytics.loading}>
      {analytics.loading ? <div className="lp-heatmap-skeleton" role="status" aria-label="Loading learning activity"><i /></div> : analytics.error ? <div className="lp-heatmap-error" role="alert">Activity could not be loaded. <button type="button" onClick={analytics.retry}>Retry</button></div> : <div className="lp-heatmap-graph" role="group" aria-label="Learning activity heatmap for 52 weeks">
        <div className="lp-heatmap-weekday-labels"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span>Sun</span></div>
        <div className="lp-heatmap-weeks">{weeks.map((week, index) => <div className="lp-heatmap-week" key={week.sunday.toISOString()}>
          <span className="lp-heatmap-month" aria-hidden="true">{week.monthLabel}</span>
          {week.days.map((day, dayIndex) => {
            const row = day.row
            const description = day.future ? `${dateLabel.format(day.date)} · future` : `${dateLabel.format(day.date)} · ${row?.study_seconds ? studyDuration(row.study_seconds) + ' study' : 'No study time'} · ${row?.lessons_completed ?? 0} lessons · ${row?.quiz_attempts ?? 0} quizzes · ${row?.activity_events ?? 0} learning actions`
            return <button key={day.key} type="button" disabled={day.future} aria-label={description} aria-pressed={selectedDate === day.key || (!selectedDate && day.key === range.to)} title={description} onClick={() => setSelectedDate(day.key)} className={`lp-heatmap-cell${day.active ? ` level-${day.level}` : ''}${day.future ? ' is-future' : ''}`} data-week={index} data-weekday={weekdayNames[dayIndex]} />
          })}
        </div>)}</div>
      </div>}
    </div>
    {selected && <div className="lp-heatmap-selected" aria-live="polite"><div className="lp-heatmap-selected-date"><strong>{dateLabel.format(selected.date)}</strong><span>{selected.active ? 'Learning activity recorded' : 'No activity recorded'}</span></div><dl><div><dt>Study time</dt><dd>{studyDuration(selected.row?.study_seconds ?? 0)}</dd></div><div><dt>Lessons</dt><dd>{selected.row?.lessons_completed ?? 0}</dd></div><div><dt>Quizzes</dt><dd>{selected.row?.quiz_attempts ?? 0}</dd></div><div><dt>Learning actions</dt><dd>{selected.row?.activity_events ?? 0}</dd></div></dl></div>}
    {data && !activeDays && <p className="lp-heatmap-empty">No learning activity is recorded in this 52-week period yet. Your progress will appear here as you complete lessons, take quizzes or study course videos.</p>}
    <div className="lp-heatmap-legend"><span>Less</span>{[0, 1, 2, 3, 4].map(level => <i key={level} className={level ? `level-${level}` : ''} aria-hidden="true" />)}<span>More</span></div>
  </section>
}

type ChartMetric = 'study_seconds' | 'lessons_completed' | 'quiz_attempts'

function ActivityChart({ rows, metricKey, selectedStart, onSelectRow }: {
  rows: ActivityBucket[]
  metricKey?: ChartMetric
  selectedStart?: string
  onSelectRow?: (row: ActivityBucket) => void
}) {
  const width = 840
  const height = 300
  const left = 116
  const right = 18
  const top = 18
  const rowHeight = 78
  const plotWidth = width - left - right
  const metrics = [
    { key: 'study_seconds', label: 'Study time', color: '#2563EB', value: (row: ActivityBucket) => row.study_seconds },
    { key: 'lessons_completed', label: 'Lessons completed', color: '#12804A', value: (row: ActivityBucket) => row.lessons_completed },
    { key: 'quiz_attempts', label: 'Quiz attempts', color: '#C27A00', value: (row: ActivityBucket) => row.quiz_attempts },
  ] as const
  const visibleMetrics = metricKey ? metrics.filter(metric => metric.key === metricKey) : metrics
  const visibleHeight = metricKey ? 220 : height
  const visibleRowHeight = metricKey ? 185 : rowHeight
  const labelStep = Math.max(1, Math.ceil(rows.length / 7))
  const chartLabel = metricKey ? `${metricKey === 'study_seconds' ? 'Study hours' : visibleMetrics[0].label} over the selected date range` : 'Study time, lesson completions, and quiz attempts over the selected date range'
  if (metricKey) {
    const metric = visibleMetrics[0]
    const values = rows.map(metric.value)
    const maximum = Math.max(...values, 1)
    const axisMaximum = Math.max(3, Math.ceil(maximum / 3) * 3)
    const leftAxis = 42
    const rightAxis = 12
    const chartTop = 22
    const chartBottom = 30
    const chartWidth = width - leftAxis - rightAxis
    const chartHeight = visibleHeight - chartTop - chartBottom
    const tickValues = [axisMaximum, Math.round(axisMaximum * 2 / 3), Math.round(axisMaximum / 3), 0]
    const barWidth = Math.min(19, Math.max(4, chartWidth / rows.length * .62))
    const labelIndices = new Set([0, Math.floor((rows.length - 1) / 2), rows.length - 1])
    return <div className="lp-analytics-bars-scroll"><svg className="lp-analytics-chart lp-analytics-bars" viewBox={`0 0 ${width} ${visibleHeight}`} role="img" aria-label={chartLabel}>
      <title>{metric.label}</title>
      <desc>Daily bars show {metric.label.toLowerCase()} for the selected date range. Select a bar to inspect that date.</desc>
      {tickValues.map((value, index) => {
        const y = chartTop + chartHeight * index / 3
        return <g key={`${value}-${index}`}><line x1={leftAxis} y1={y} x2={width - rightAxis} y2={y} className="lp-chart-grid" /><text x={leftAxis - 8} y={y + 4} textAnchor="end" className="lp-chart-axis">{value}</text></g>
      })}
      {rows.map((row, index) => {
        const value = values[index]
        const barHeight = value ? Math.max(2, value / axisMaximum * chartHeight) : 0
        const x = leftAxis + (index + .5) * chartWidth / rows.length - barWidth / 2
        const y = chartTop + chartHeight - barHeight
        const label = `${row.label}: ${value} ${metricKey === 'study_seconds' ? 'seconds' : metricKey === 'quiz_attempts' ? 'quiz attempts' : 'lessons completed'}`
        return <g key={row.start} role="button" tabIndex={0} aria-label={label} aria-pressed={selectedStart === row.start}
          onClick={() => onSelectRow?.(row)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelectRow?.(row) } }}>
          {selectedStart === row.start && <rect x={x - 3} y={chartTop} width={barWidth + 6} height={chartHeight} rx="4" className="lp-chart-selection" />}
          {barHeight > 0 && <rect x={x} y={y} width={barWidth} height={barHeight} rx="3" className="lp-chart-bar" style={{ fill: metric.color }} />}
          <rect x={x - 3} y={chartTop} width={barWidth + 6} height={chartHeight} className="lp-chart-hit-area" />
          <title>{label}</title>
        </g>
      })}
      {rows.map((row, index) => labelIndices.has(index) ? <text key={row.start} x={leftAxis + (index + .5) * chartWidth / rows.length} y={visibleHeight - 5} textAnchor={index === 0 ? 'start' : index === rows.length - 1 ? 'end' : 'middle'} className="lp-chart-date">{row.label}</text> : null)}
    </svg></div>
  }
  return <svg className="lp-analytics-chart" viewBox={`0 0 ${width} ${visibleHeight}`} role="img" aria-label={chartLabel} preserveAspectRatio="none">
    <title>Learning activity</title>
    <desc>{metricKey ? `Trend line for ${visibleMetrics[0].label.toLowerCase()}.` : 'Three separate trend lines show verified video study time, completed lessons, and quiz attempts.'}</desc>
    {visibleMetrics.map((metric, metricIndex) => {
      const values = rows.map(metric.value)
      const max = Math.max(...values, 1)
      const points = values.map((value, index) => {
        const x = left + (rows.length <= 1 ? plotWidth / 2 : index * plotWidth / (rows.length - 1))
        const y = top + metricIndex * visibleRowHeight + visibleRowHeight - 20 - (value / max) * (visibleRowHeight - 35)
        return { x, y, value, row: rows[index] }
      })
      return <g key={metric.key}>
        <text x="4" y={top + metricIndex * visibleRowHeight + 20} className="lp-chart-label">{metric.label}</text>
        <line x1={left} y1={top + metricIndex * visibleRowHeight + visibleRowHeight - 18} x2={width - right} y2={top + metricIndex * visibleRowHeight + visibleRowHeight - 18} className="lp-chart-grid" />
        <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke={metric.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {points.map(point => <circle key={point.row.start} cx={point.x} cy={point.y} r="3.5" fill={metric.color}>
          <title>{point.row.label}: {point.value} {metric.key === 'study_seconds' ? 'hours' : metric.key === 'quiz_attempts' ? 'attempts' : 'lessons'}</title>
        </circle>)}
      </g>
    })}
    {rows.map((row, index) => index % labelStep === 0 || index === rows.length - 1 ? <text key={row.start} x={left + (rows.length <= 1 ? plotWidth / 2 : index * plotWidth / (rows.length - 1))} y={visibleHeight - 5} textAnchor="middle" className="lp-chart-date">{row.label}</text> : null)}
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

export function StudentAnalyticsPage() {
  const initial = defaultDates()
  const [draft, setDraft] = useState(initial)
  const [interval, setInterval] = useState<'day' | 'week' | 'month'>('day')
  const [downloadError, setDownloadError] = useState('')
  const [chartMetric, setChartMetric] = useState<ChartMetric>('study_seconds')
  const [selectedStart, setSelectedStart] = useState<string | null>(null)
  const [showAllActivity, setShowAllActivity] = useState(false)
  const earliestAllowed = new Date(`${draft.to}T12:00:00`)
  earliestAllowed.setDate(earliestAllowed.getDate() - 365)
  const latestAllowed = dateInput(new Date())
  const path = `/learning/analytics/?from=${draft.from}&to=${draft.to}&interval=${interval}`
  const analytics = useRefreshingAnalytics(path)
  const data = analytics.data
  const selectedActivity = data?.activity.find(row => row.start === selectedStart) ?? data?.activity.at(-1)

  function selectQuickRange(days: 7 | 30) {
    const from = new Date(`${draft.to}T12:00:00`)
    from.setDate(from.getDate() - days + 1)
    setDraft(current => ({ ...current, from: dateInput(from) }))
    setSelectedStart(null)
  }

  async function downloadReport() {
    setDownloadError('')
    try {
      const response = await api.get('/learning/analytics/', { params: { from: draft.from, to: draft.to, interval, download: 'csv' }, responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = 'student-progress-report.csv'
      link.click()
      URL.revokeObjectURL(url)
    } catch { setDownloadError('The report could not be downloaded. Try again.') }
  }

  return <main className="lp-page lp-analytics-page">
    <header className="lp-analytics-page-heading"><div><Link className="lp-analytics-back-link" to="/lms/"><span aria-hidden="true">←</span> Dashboard</Link><h1>Learning progress</h1><p>Study activity, course progress and assessments.</p></div><button type="button" className="lp-analytics-report-link" onClick={() => void downloadReport()} disabled={!data}><PortalIcon name="arrow" /> Download report</button></header>
    <section className="lp-analytics-filters" aria-label="Analytics date filters"><label>From<input type="date" value={draft.from} min={dateInput(earliestAllowed)} max={draft.to} onChange={event => { setDraft(current => ({ ...current, from: event.target.value })); setSelectedStart(null) }} /></label><label>To<input type="date" value={draft.to} min={draft.from} max={latestAllowed} onChange={event => { setDraft(current => ({ ...current, to: event.target.value })); setSelectedStart(null) }} /></label><label>Group by<select value={interval} onChange={event => { setInterval(event.target.value as typeof interval); setSelectedStart(null) }}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></label><div className="lp-analytics-range-tabs" role="group" aria-label="Quick date range"><button type="button" onClick={() => selectQuickRange(7)}>7 days</button><button type="button" onClick={() => selectQuickRange(30)}>30 days</button></div></section>
    {downloadError && <p role="alert" className="lp-error-text">{downloadError}</p>}
    <RequestStatus {...analytics} />
    {data && <>
      <div className="lp-analytics-page-overview">
        <article><span className="lp-analytics-stat-icon blue"><PortalIcon name="clock" /></span><div><strong>{duration(data.overview.range_study_seconds ?? 0)}</strong><small>Study time</small></div></article>
        <article><span className="lp-analytics-stat-icon green"><PortalIcon name="book" /></span><div><strong>{data.overview.range_lessons_completed ?? 0}</strong><small>Lessons completed</small></div></article>
        <article><span className="lp-analytics-stat-icon amber"><PortalIcon name="check" /></span><div><strong>{data.overview.quiz_average === null ? '—' : `${data.overview.quiz_average}%`}</strong><small>Quiz average</small></div></article>
      </div>
      <section className="lp-card lp-analytics-detail-card lp-analytics-main-chart" aria-labelledby="analytics-activity-title">
        <div className="lp-analytics-chart-heading">
          <div><h2 id="analytics-activity-title">Learning activity</h2><p>{data.overview.active_days} active days · {data.range?.from} – {data.range?.to}</p></div>
          <div className="lp-chart-metric-switch" role="group" aria-label="Chart metric">{([{key:'study_seconds',label:'Study time'},{key:'lessons_completed',label:'Lessons'},{key:'quiz_attempts',label:'Quizzes'}] as const).map(metric=><button key={metric.key} type="button" aria-pressed={chartMetric===metric.key} onClick={()=>{setChartMetric(metric.key);setSelectedStart(null)}}>{metric.label}</button>)}</div>
        </div>
        {data.activity.length ? <>
          <p className="lp-chart-unit-label">{chartMetric === 'study_seconds' ? 'Study time (seconds)' : chartMetric === 'lessons_completed' ? 'Lessons completed' : 'Quiz attempts'}</p>
          <ActivityChart rows={data.activity} metricKey={chartMetric} selectedStart={selectedActivity?.start} onSelectRow={row => setSelectedStart(row.start)} />
          {selectedActivity && <p className="lp-analytics-chart-detail" aria-live="polite"><strong>{selectedActivity.label}</strong><span>{duration(selectedActivity.study_seconds)} study</span><span>{selectedActivity.lessons_completed} lessons</span><span>{selectedActivity.quiz_attempts} quizzes</span></p>}
        </> : <p className="lp-empty-line">No activity in this date range.</p>}
      </section>
      <div className="lp-analytics-page-columns">
        <section className="lp-card lp-analytics-detail-card"><div className="lp-card-head"><div><h2>Course progress</h2><p className="lp-muted">Progress in courses you can currently access</p></div><Link className="lp-text-button" to="/lms/my-learning">My Learning <PortalIcon name="arrow" /></Link></div>{data.courses.length ? <ul className="lp-analytics-detail-courses">{data.courses.map(course => <li key={course.slug ?? course.title}><div><strong>{course.title}</strong><span>{course.progress_percent}%</span></div><progress value={course.progress_percent} max="100" aria-label={`${course.title}: ${course.progress_percent}% complete`} /><small>{course.completed_lessons} of {course.total_lessons} lessons · {dateLabel(course.last_activity)}</small></li>)}</ul> : <p className="lp-empty-line">No course progress recorded yet.</p>}</section>
        <section className="lp-card lp-analytics-detail-card"><div className="lp-card-head"><div><h2>Quiz performance</h2><p className="lp-muted">Recent assessment attempts in this range</p></div></div>{data.assessment_history?.length ? <ul className="lp-analytics-assessment-list">{data.assessment_history.slice(0, 10).map(attempt => <li key={attempt.id}><span className={`lp-analytics-score${attempt.score >= 80 ? ' is-pass' : ''}`}>{attempt.score}%</span><div><strong>{attempt.lesson_title}</strong><small>{attempt.course_title} · {attempt.correct_count}/{attempt.question_count} correct</small></div><time>{dateLabel(attempt.created_at)}</time></li>)}</ul> : <p className="lp-empty-line">No quiz attempts in this date range.</p>}</section>
      </div>
      {interval === 'day' && <section className="lp-card lp-analytics-detail-card lp-analytics-daily-breakdown"><div className="lp-card-head"><div><h2>Daily activity</h2><p className="lp-muted">Verified activity by date</p></div><button type="button" className="lp-text-button" onClick={() => setShowAllActivity(value => !value)}>{showAllActivity ? 'Show less' : 'Show all'}</button></div><div className="lp-analytics-daily-table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Study time</th><th scope="col">Lessons</th><th scope="col">Quizzes</th></tr></thead><tbody>{(showAllActivity ? data.activity : data.activity.slice(-4)).slice().reverse().map(row => <tr key={row.start}><th scope="row">{row.label}</th><td>{duration(row.study_seconds)}</td><td>{row.lessons_completed}</td><td>{row.quiz_attempts}</td></tr>)}</tbody></table></div></section>}
      {Boolean(data.weak_topics?.length || data.insights?.length) && <section className="lp-analytics-insights-strip"><div className="lp-card-head"><div><h2>Learning insights</h2><p className="lp-muted">Based on your recorded activity and current lesson attempts</p></div></div>{data.insights?.length ? <ul className="lp-analytics-insights">{data.insights.map((insight, index) => <li key={index}>{insight}</li>)}</ul> : null}{data.weak_topics?.length ? <div className="lp-analytics-weak-topics"><h3>Topics to revisit</h3>{data.weak_topics.map(topic => <span key={topic.slug}>{topic.title} · {topic.average_score}% average across {topic.attempts} attempts</span>)}</div> : null}</section>}
      {data.tracking_note && <p className="lp-analytics-tracking-note">{data.tracking_note}</p>}
    </>}
  </main>
}
