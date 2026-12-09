import type { ReactNode } from 'react'
import type { User } from '../../frontend/src/lib/types'

const shapes = {
  circle: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
  menu: 'M3 5h18M3 12h18M3 19h18',
  cap: 'M2 9l10-6 10 6-10 6zM6 12v5l6 4 6-4v-5m4-3v7',
  home: 'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
  book: 'M12 6v15M12 6C8 3 5 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-6-1-10 2z',
  code: 'M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2z',
  jobs: 'M3 7h18v14H3zM8 7V3h8v4M3 12h18m-11 0v3h4v-3',
  community: 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM2 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2zM18 3a4 4 0 0 1 0 8m2 3a5 5 0 0 1 3 5',
  rocket: 'M8 16l-4 4m3-7L3 11l6-5 3 1m5 5 1 3-5 6-2-4M7 13C11 5 16 2 22 2c0 6-3 11-11 15zM16 8h.01',
  layers: 'M12 2l10 6-10 6L2 8zm10 10-10 6-10-6m20 4-10 6-10-6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9m-8 12a2 2 0 0 0 4 0',
  play: 'M7 3l15 9-15 9z',
  check: 'M21 11a9 9 0 1 1-5-8m-8 8 4 4 9-10',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM12 6v6l4 2',
  flame: 'M13 2c1 5 6 7 6 12a7 7 0 1 1-14 0c0-2 1-5 3-7 0 3 2 4 3 4 2-3 2-6 2-9z',
  chip: 'M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  lock: 'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4',
  trophy: 'M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 5v5m-4 0h8',
  calendar: 'M3 5h18v16H3zM3 10h18M8 2v5m8-5v5',
  card: 'M2 6h20v13H2zM2 10h20M6 15h4',
  award: 'M18 9A6 6 0 1 1 6 9a6 6 0 0 1 12 0zM8.5 14 7 22l5-3 5 3-1.5-8',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  map: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zm0-9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  video: 'M2 6h14v12H2zm14 4 6-4v12l-6-4',
  file: 'M14 2H6v20h12V6zM14 2v4h4M9 13h6m-6 4h6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zm-3-10 2 2 4-4',
} as const

export type IconName = keyof typeof shapes

export function PortalIcon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name]} /></svg>
}

export function learnerName(user: User) {
  return [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Learner'
}

export function LearnerAvatar({ user }: { user: User }) {
  return <span className="lp-avatar" aria-hidden="true">
    {user.avatar_url ? <img src={user.avatar_url} alt="" /> : learnerName(user).charAt(0).toUpperCase()}
  </span>
}

export function PageHeader({ icon, title, children, actions }: { icon: IconName; title: string; children?: ReactNode; actions?: ReactNode }) {
  return <header className="lp-page-head ui-on-dark">
    <span className="lp-page-icon"><PortalIcon name={icon} /></span>
    <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
    {actions && <div className="lp-page-actions">{actions}</div>}
  </header>
}

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return <section className="lp-empty">
    <span className="lp-page-icon"><PortalIcon name={icon} /></span>
    <h2>{title}</h2>
    {children && <p>{children}</p>}
    {action}
  </section>
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'; children: ReactNode }) {
  return <span className={`lp-badge lp-badge-${tone}`}>{children}</span>
}

export function StatChips({ items }: { items: { icon: IconName; label: string; value: ReactNode }[] }) {
  return <dl className="lp-chips">{items.map((item, index) => <div key={item.label} className={`lp-tone-${index % 4}`}>
    <span className="lp-chip-icon"><PortalIcon name={item.icon} /></span>
    <dt>{item.label}</dt><dd>{item.value}</dd>
  </div>)}</dl>
}
