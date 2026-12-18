import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { PortalIcon } from './portal-visuals'

interface LessonRef { title: string; slug: string; course_slug: string | null }
interface ClassRow { id: number; title: string; starts_at: string; ends_at: string; batch: string; mode: 'online' | 'offline'; classroom: { name: string } | null }

export interface Dashboard {
  today: string
  today_activity?: { study_seconds: number; lessons_completed: number; quiz_attempts: number; actions: number }
  completed_courses?: number
  study_seconds?: number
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

export const lessonLink = (item: LessonRef) => item.course_slug ? `/lms/learn/${item.course_slug}/${item.slug}/` : '/lms/'
const day = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow' })
const dayNumber = new Intl.DateTimeFormat('en-IN', { day: 'numeric' })
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Days studied this week against the learner's own goal, which they can change here. */
export function WeeklyGoal({ goal, streak, today, onSaved }: { goal: Dashboard['goal']; streak: Dashboard['streak']; today: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState(goal.days_per_week)
  const [error, setError] = useState('')
  const met = goal.active_days >= goal.days_per_week
  const weekProgress = Math.min(100, Math.round(goal.active_days / goal.days_per_week * 100))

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

  return <section className="lp-card lp-week-card" aria-labelledby="goal-heading">
    <div className="lp-card-head">
      <h2 id="goal-heading"><PortalIcon name="target" /> Your week</h2>
      {!editing && <button type="button" className="lp-text-button" onClick={() => setEditing(true)}>Edit goal</button>}
    </div>
    <p className="lp-week-summary"><strong>{goal.active_days} of {goal.days_per_week}</strong> study days
      <span>{met ? 'Goal reached' : `${goal.days_per_week - goal.active_days} to go`}</span></p>
    <div className="lp-week-progress" role="progressbar" aria-label="Weekly study goal" aria-valuenow={weekProgress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${weekProgress}%` }} /></div>
    <ol className="lp-week" aria-label="Days studied this week">
      {goal.week.map(entry => <li key={entry.date} className={`${entry.active ? 'on' : ''}${entry.date === today ? ' today' : ''}`.trim()}
        aria-label={`${longDay.format(new Date(`${entry.date}T12:00:00`))}: ${entry.active ? 'studied' : 'not studied'}`}>
        <span>{day.format(new Date(`${entry.date}T12:00:00`))}</span>
        <strong>{entry.active ? <PortalIcon name="check" /> : dayNumber.format(new Date(`${entry.date}T12:00:00`))}</strong>
      </li>)}
    </ol>
    <p className="lp-muted"><PortalIcon name="flame" /> {streak.current ? `${plural(streak.current, 'day')} streak` : 'Study today to start a streak'} · best {plural(streak.longest, 'day')}</p>
    {editing && <div className="lp-goal-edit">
      <label htmlFor="goal-days">Study days per week</label>
      <select id="goal-days" value={target} onChange={e => setTarget(Number(e.target.value))}>
        {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}</option>)}</select>
      <button type="button" className="lp-button" onClick={() => void save()}>Save</button>
      <button type="button" className="lp-button lp-secondary" onClick={() => setEditing(false)}>Cancel</button>
    </div>}
    {error && <p role="alert" className="lp-field-error">{error}</p>}
  </section>
}

/** Classes in the next 14 days and assignments that need the learner, merged into one short list. */
export function UpcomingWork({ data, limit = 4 }: { data: Dashboard; limit?: number }) {
  const items = [
    ...data.resubmit.map(item => ({ key: `r-${item.slug}`, icon: 'file' as const, title: item.title, to: lessonLink(item),
      detail: `Resubmit assignment · scored ${item.score}%`, tone: 'warning' })),
    ...data.upcoming_classes.map(session => ({ key: `c-${session.id}`, icon: 'calendar' as const, title: session.title, to: '/lms/classes',
      detail: `${longDay.format(new Date(session.starts_at))}, ${time.format(new Date(session.starts_at))} · ${session.mode === 'online' ? 'Online' : session.classroom?.name ?? 'Classroom'}`, tone: '' })),
    ...data.awaiting_review.map(item => ({ key: `a-${item.slug}`, icon: 'file' as const, title: item.title, to: lessonLink(item),
      detail: `Assignment awaiting review since ${shortDate.format(new Date(item.submitted_at))}`, tone: '' })),
  ].slice(0, limit)
  if (!items.length) return null
  return <section className="lp-card" aria-labelledby="upcoming-heading">
    <div className="lp-card-head"><h2 id="upcoming-heading"><PortalIcon name="calendar" /> Coming up</h2>
      <Link className="lp-text-button" to="/lms/classes">All classes</Link></div>
    <ul className="lp-rows">{items.map(item => <li key={item.key}>
      <span className={`lp-row-icon ${item.tone}`}><PortalIcon name={item.icon} /></span>
      <Link to={item.to}><strong>{item.title}</strong><small>{item.detail}</small></Link>
    </li>)}</ul>
  </section>
}

export function RecentActivity({ data }: { data: Dashboard }) {
  if (!data.recent_activity.length) return null
  return <section className="lp-card" aria-labelledby="activity-heading">
    <div className="lp-card-head"><h2 id="activity-heading"><PortalIcon name="clock" /> Recent activity</h2></div>
    <ul className="lp-rows">{data.recent_activity.slice(0, 6).map((event, index) => <li key={index}>
      <span className="lp-row-icon"><PortalIcon name={event.kind === 'video' ? 'video' : event.kind === 'quiz' ? 'check' : 'file'} /></span>
      <span><strong>{event.title}</strong><small>{event.detail} · {shortDate.format(new Date(event.at))}</small></span>
    </li>)}</ul>
  </section>
}
