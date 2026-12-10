import { Fragment, useEffect, useState } from 'react'
import { adminApi, type Paged } from './api'
import { useDebounced, when } from './pages'

export type Role = 'super_admin' | 'admin' | 'instructor' | 'mentor' | 'placement_officer' | 'organization_admin'

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  instructor: 'Instructor',
  mentor: 'Mentor',
  placement_officer: 'Placement Officer',
  organization_admin: 'Organization Admin',
}

// Roles a Super Admin can grant here; Super Admin itself is managed in Django admin.
const ASSIGNABLE: Role[] = ['admin', 'instructor', 'mentor', 'placement_officer']

interface UserRow {
  id: number
  username: string
  email: string
  phone: string
  first_name: string
  last_name: string
  is_active: boolean
  is_staff: boolean
  date_joined: string
  roles: Role[]
}

function useList<T>(endpoint: string, params: Record<string, string | number | undefined>, reload: number) {
  const [data, setData] = useState<Paged<T> | null>(null)
  const [error, setError] = useState('')
  const key = JSON.stringify(params)
  useEffect(() => {
    let active = true
    adminApi.get<Paged<T>>(endpoint, { params: JSON.parse(key) })
      .then((r) => { if (active) { setData(r.data); setError('') } })
      .catch(() => { if (active) setError('This list could not be loaded. Refresh the page to try again.') })
    return () => { active = false }
  }, [endpoint, key, reload])
  return { data, error }
}

function Pager({ count, page, setPage }: { count?: number; page: number; setPage: (page: number) => void }) {
  const pages = count === undefined ? 1 : Math.max(1, Math.ceil(count / 25))
  return <div className="ad-pager">
    <span>{count === undefined ? 'Loading…' : `${count} total`}</span>
    <div>
      <button type="button" className="ad-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="ad-btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
    </div>
  </div>
}

function RoleEditor({ user, onSaved, onCancel }: { user: UserRow; onSaved: () => void; onCancel: () => void }) {
  const [roles, setRoles] = useState<Role[]>(user.roles.filter((role) => ASSIGNABLE.includes(role)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const toggle = (role: Role) => setRoles((current) => current.includes(role) ? current.filter((r) => r !== role) : [...current, role])

  async function save() {
    setBusy(true)
    setError('')
    try {
      await adminApi.put(`/users/${user.id}/roles/`, { roles })
      onSaved()
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setError(detail ?? 'Roles were not saved. Try again.')
      setBusy(false)
    }
  }

  return <fieldset className="ad-role-editor">
    <legend>Roles for {user.username}</legend>
    {ASSIGNABLE.map((role) => <label key={role}>
      <input type="checkbox" checked={roles.includes(role)} onChange={() => toggle(role)} disabled={busy} /> {ROLE_LABELS[role]}
    </label>)}
    <p className="ad-muted">Admin opens every staff section the account has model permissions for. Changes apply on the account's next request.</p>
    {error && <p className="ad-error" role="alert">{error}</p>}
    <div className="ad-role-actions">
      <button type="button" className="ad-btn ad-btn-primary" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save roles'}</button>
      <button type="button" className="ad-btn" onClick={onCancel} disabled={busy}>Cancel</button>
    </div>
  </fieldset>
}

export function UsersPage({ canManageRoles, currentUserId }: { canManageRoles: boolean; currentUserId: number }) {
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<number>()
  const [reload, setReload] = useState(0)
  const [saved, setSaved] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState<number>()
  const dq = useDebounced(q)
  const { data, error } = useList<UserRow>('/users/', { q: dq || undefined, role: role || undefined, page }, reload)
  useEffect(() => setPage(1), [dq, role])

  async function deleteUser(user: UserRow) {
    if (!window.confirm(`Delete ${user.username} permanently? This removes the account and its learning data. Admin accounts are protected.`)) return
    setDeleting(user.id)
    setDeleteError('')
    setSaved('')
    try {
      await adminApi.delete(`/users/${user.id}/`)
      setSaved(`User ${user.username} was deleted.`)
      setReload((n) => n + 1)
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
      setDeleteError(detail ?? `Could not delete ${user.username}. Try again.`)
    } finally {
      setDeleting(undefined)
    }
  }

  return <>
    <h1 className="ad-h1">Users</h1>
    <div className="ad-filters">
      <input type="search" placeholder="Search by username, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
      <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
        <option value="">All accounts</option>
        {ASSIGNABLE.map((value) => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
      </select>
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    {deleteError && <p className="ad-error" role="alert">{deleteError}</p>}
    {saved && <p className="ad-notice ok" role="status">{saved}</p>}
    <div className="ad-tablewrap">
      <table className="ad-table">
        <thead><tr><th>Joined</th><th>Username</th><th>Email</th><th>Phone</th><th>Roles</th>{canManageRoles && <th><span className="sr-only">Actions</span></th>}</tr></thead>
        <tbody>
          {data?.results.map((user) => <Fragment key={user.id}>
            <tr>
              <td className="nowrap">{when(user.date_joined)}</td>
              <td>{user.username}{!user.is_active && <span className="ad-muted"> (inactive)</span>}</td>
              <td>{user.email || '—'}</td>
              <td>{user.phone || '—'}</td>
              <td>{user.roles.length ? user.roles.map((r) => ROLE_LABELS[r]).join(', ') : <span className="ad-muted">Student</span>}</td>
              {canManageRoles && <td className="nowrap">
                {user.roles.includes('super_admin') || user.id === currentUserId
                  ? <span className="ad-muted">Managed in Django admin</span>
                  : <>
                    <button type="button" className="ad-btn" aria-expanded={editing === user.id}
                      onClick={() => { setSaved(''); setEditing(editing === user.id ? undefined : user.id) }}>Edit roles</button>{' '}
                    {user.is_staff
                      ? <span className="ad-muted">Admin protected</span>
                      : <button type="button" className="ad-btn ad-btn-danger" disabled={deleting === user.id} onClick={() => void deleteUser(user)}>{deleting === user.id ? 'Deleting…' : 'Delete'}</button>}
                  </>}
              </td>}
            </tr>
            {canManageRoles && editing === user.id && <tr>
              <td colSpan={6}>
                <RoleEditor user={user} onCancel={() => setEditing(undefined)}
                  onSaved={() => { setEditing(undefined); setSaved(`Roles updated for ${user.username}.`); setReload((n) => n + 1) }} />
              </td>
            </tr>}
          </Fragment>)}
          {data && data.results.length === 0 && <tr><td colSpan={canManageRoles ? 6 : 5} className="ad-muted">No accounts match these filters.</td></tr>}
        </tbody>
      </table>
    </div>
    <Pager count={data?.count} page={page} setPage={setPage} />
  </>
}

interface AuditRow {
  id: number
  created_at: string
  actor: string
  action: string
  target_type: string
  target_id: string
  changes: Record<string, unknown>
}

const ACTION_LABELS: Record<string, string> = { 'user.roles_changed': 'Roles changed', 'user.deleted': 'User deleted' }

function describe(row: AuditRow) {
  if (row.action === 'user.roles_changed') {
    const list = (value: unknown) => (Array.isArray(value) && value.length ? value.map((r) => ROLE_LABELS[r as Role] ?? String(r)).join(', ') : 'Student')
    return `${list(row.changes.before)} → ${list(row.changes.after)}`
  }
  if (row.action === 'user.deleted') return 'Account removed'
  return JSON.stringify(row.changes)
}

export function AuditLogPage() {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDebounced(q)
  const { data, error } = useList<AuditRow>('/audit-log/', { q: dq || undefined, page }, 0)
  useEffect(() => setPage(1), [dq])

  return <>
    <h1 className="ad-h1">Audit log</h1>
    <p className="ad-muted">Sensitive staff actions, newest first. Entries cannot be edited or deleted.</p>
    <div className="ad-filters">
      <input type="search" placeholder="Search by staff username, action or record ID…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search audit log" />
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    <div className="ad-tablewrap">
      <table className="ad-table">
        <thead><tr><th>When</th><th>Staff</th><th>Action</th><th>Record</th><th>Change</th></tr></thead>
        <tbody>
          {data?.results.map((row) => <tr key={row.id}>
            <td className="nowrap">{when(row.created_at)}</td>
            <td>{row.actor || '—'}</td>
            <td>{ACTION_LABELS[row.action] ?? row.action}</td>
            <td>{row.target_type} #{row.target_id}</td>
            <td>{describe(row)}</td>
          </tr>)}
          {data && data.results.length === 0 && <tr><td colSpan={5} className="ad-muted">No audit entries match.</td></tr>}
        </tbody>
      </table>
    </div>
    <Pager count={data?.count} page={page} setPage={setPage} />
  </>
}
