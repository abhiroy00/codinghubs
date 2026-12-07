import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { RequestStatus, type usePortalData } from './portal-data'

interface LessonRef { title: string; slug: string; course_slug: string | null }
interface ClassRow { id: number; title: string; starts_at: string; ends_at: string; batch: string; mode: 'online' | 'offline'; classroom: { name: string } | null }

export interface Dashboard {
  today: string
  completed_courses?: number
  watched_seconds?: number
  streak: { current: number; longest: number; active_today: boolean }
  goal: { days_per_week: number; active_days: number; week: { date: string; active: boolean }[] }
  continue: (LessonRef & { parts_done: number; best_score: number })[]
  awaiting_review: (LessonRef & { submitted_at: string })[]
  resubmit: (LessonRef & { score: number; reviewed_at: string })[]
  upcoming_classes: ClassRow[]
  recent_activity: { kind: string; title: string; detail: string; at: string }[]
  certificates: number
  unread_notifications: number
}

const lessonLink = (item: LessonRef) => item.course_slug ? `/lms/learn/${item.course_slug}/${item.slug}/` : '/lms/'
const day = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow' })
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Goal({ goal, onSaved }: { goal: Dashboard['goal']; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(goal.days_per_week)
  const [error, setError] = useState('')
  const met = goal.active_days >= goal.days_per_week

  async function save() {
    setError('')
    try {
      await api.patch('/auth/profile/student/', { weekly_goal_days: target })
      setEditing(false)
      onSaved()
    } catch {
      setError('The goal was not saved. Try again.')
    }
  }

  return <section className="lp-panel lp-stat" aria-labelledby="goal-heading">
    <h2 id="goal-heading">This week</h2>
    <p className="lp-stat-value">{goal.active_days}<span> of {goal.days_per_week} days</span></p>
    <ol className="lp-week" aria-label="Days studied this week">
      {goal.week.map(entry => <li key={entry.date} className={entry.active ? 'on' : undefined}
        aria-label={`${longDay.format(new Date(entry.date))}: ${entry.active ? 'studied' : 'not studied'}`}>{day.format(new Date(entry.date))}</li>)}
    </ol>
    <p className="lp-muted">{met ? 'Weekly goal reached.' : `${plural(goal.days_per_week - goal.active_days, 'more day')} to reach your goal.`}</p>
    {editing ? <div className="lp-actions">
      <label>Days per week<select id="goal-days" value={target} onChange={e => setTarget(Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <button type="button" className="lp-button" onClick={() => void save()}>Save goal</button>
      <button type="button" className="lp-button lp-secondary" onClick={() => setEditing(false)}>Cancel</button>
    </div> : <button type="button" className="lp-link" onClick={() => setEditing(true)}>Change weekly goal</button>}
    {error && <p role="alert" className="lp-field-error">{error}</p>}
  </section>
}

export function DashboardSummary({ dashboard }: { dashboard: ReturnType<typeof usePortalData<Dashboard>> }) {
  const data = dashboard.data
  if (!data) return <RequestStatus {...dashboard} />
  const work = data.awaiting_review.length + data.resubmit.length
  return <div className="lp-dashboard">
    <div className="lp-stats">
      <section className="lp-panel lp-stat" aria-labelledby="streak-heading">
        <h2 id="streak-heading">Learning streak</h2>
        <p className="lp-stat-value">{data.streak.current}<span> {data.streak.current === 1 ? 'day' : 'days'}</span></p>
        <p className="lp-muted">{data.streak.active_today ? 'You studied today.' : data.streak.current ? 'Study today to keep your streak.' : 'Complete a lesson part, quiz or video to start a streak.'}
          {' '}Longest: {plural(data.streak.longest, 'day')}.</p>
      </section>
      <Goal key={data.goal.days_per_week} goal={data.goal} onSaved={dashboard.retry} />
      <section className="lp-panel lp-stat" aria-labelledby="records-heading">
        <h2 id="records-heading">Records</h2>
        <p><Link to="/lms/certificates">{plural(data.certificates, 'certificate')}</Link></p>
        <p><Link to="/lms/classes">{plural(data.unread_notifications, 'unread class notice')}</Link></p>
      </section>
    </div>

    <div className="lp-grid">
      <section className="lp-panel" aria-labelledby="continue-heading">
        <h2 id="continue-heading">Continue learning</h2>
        {data.continue.length ? <ul className="lp-list">{data.continue.map(item => <li key={item.slug}>
          <Link to={lessonLink(item)}>{item.title}</Link>
          <span className="lp-muted">{item.parts_done} of 4 parts{item.best_score ? ` · quiz best ${item.best_score}%` : ''}</span>
        </li>)}</ul> : <p className="lp-muted">No lessons in progress. Open a course below to start one.</p>}
      </section>

      <section className="lp-panel" aria-labelledby="work-heading">
        <h2 id="work-heading">Assignments</h2>
        {work ? <ul className="lp-list">
          {data.resubmit.map(item => <li key={`r-${item.slug}`}>
            <Link to={lessonLink(item)}>{item.title}</Link>
            <span className="lp-tag lp-tag-warning">Resubmit · scored {item.score}%</span>
          </li>)}
          {data.awaiting_review.map(item => <li key={`a-${item.slug}`}>
            <Link to={lessonLink(item)}>{item.title}</Link>
            <span className="lp-tag">Awaiting review since {shortDate.format(new Date(item.submitted_at))}</span>
          </li>)}
        </ul> : <p className="lp-muted">Nothing waiting. Submitted assignments and those needing another attempt appear here.</p>}
      </section>

      <section className="lp-panel" aria-labelledby="calendar-heading">
        <h2 id="calendar-heading">Next 14 days</h2>
        {data.upcoming_classes.length ? <ul className="lp-list">{data.upcoming_classes.map(session => <li key={session.id}>
          <strong>{longDay.format(new Date(session.starts_at))}, {time.format(new Date(session.starts_at))}</strong>
          <span>{session.title}</span>
          <span className="lp-muted">{session.batch} · {session.mode === 'online' ? 'Online' : session.classroom?.name ?? 'Classroom'}</span>
        </li>)}</ul> : <p className="lp-muted">No classes scheduled in the next two weeks.</p>}
        <Link to="/lms/classes">All classes</Link>
      </section>

      <section className="lp-panel" aria-labelledby="activity-heading">
        <h2 id="activity-heading">Recent activity</h2>
        {data.recent_activity.length ? <ul className="lp-list">{data.recent_activity.map((event, index) => <li key={index}>
          <span>{event.title}</span>
          <span className="lp-muted">{event.detail} · {shortDate.format(new Date(event.at))}</span>
        </li>)}</ul> : <p className="lp-muted">Your quizzes, assignments and completed videos will appear here.</p>}
      </section>
    </div>
  </div>
}
