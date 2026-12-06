import { Fragment, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminApi, type Paged } from './api'
import { useDebounced, when } from './pages'

interface Organization {
  id: number
  name: string
  slug: string
  kind: 'college' | 'corporate'
  city: string
  contact_email: string
  is_active: boolean
  member_count: number
  admin_count: number
  created_at: string
}

interface Member { id: number; username: string; email: string; name: string; role: 'admin' | 'learner'; added_by: string; created_at: string }

interface PlanRow {
  line: number
  email: string
  name: string
  role: string
  course: string | null
  account: 'existing' | 'create' | null
  membership: 'add' | 'update' | 'unchanged' | null
  enrollment: 'grant' | 'unchanged' | null
  error: string
}

interface ImportResult {
  rows: PlanRow[]
  errors: number
  applied: boolean
  summary?: { accounts_created: number; members_added: number; members_updated: number; enrollments_granted: number }
}

type ApiFailure = { response?: { status?: number; data?: Record<string, unknown> } }

const KINDS = { college: 'College', corporate: 'Corporate' }
const ROLE = { admin: 'Organization admin', learner: 'Learner' }
const SAMPLE = 'email,first_name,last_name,role,course\nmeera@college.edu,Meera,Shah,learner,\narjun@college.edu,Arjun,Rao,learner,'

function firstError(failure: unknown, fallback: string) {
  const data = (failure as ApiFailure).response?.data
  const value = data && Object.values(data)[0]
  return Array.isArray(value) ? String(value[0]) : typeof value === 'string' ? value : fallback
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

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

function CreateOrganization({ onCreated }: { onCreated: (organization: Organization) => void }) {
  const [form, setForm] = useState({ name: '', kind: 'college', city: '', contact_email: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onCreated((await adminApi.post<Organization>('/organizations/', form)).data)
      setForm({ name: '', kind: 'college', city: '', contact_email: '' })
    } catch (failure) {
      setError(firstError(failure, 'The organization was not added. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return <form className="ad-org-form" onSubmit={submit}>
    <h2>Add an organization</h2>
    <div className="ad-org-grid">
      <label>Name<input id="org-name" required maxLength={160} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <label>Type<select id="org-kind" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>
        <option value="college">College</option><option value="corporate">Corporate</option></select></label>
      <label>City<input id="org-city" maxLength={80} value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
      <label>Contact email<input id="org-email" type="email" value={form.contact_email} onChange={e => setForm({ ...form, contact_email: e.target.value })} /></label>
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    <button className="ad-btn ad-btn-primary" disabled={busy || !form.name.trim()}>{busy ? 'Adding…' : 'Add organization'}</button>
  </form>
}

export function OrganizationList({ canCreate, root }: { canCreate: boolean; root: string }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Paged<Organization> | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [notice, setNotice] = useState('')
  const dq = useDebounced(q)
  useEffect(() => setPage(1), [dq])
  useEffect(() => {
    let active = true
    adminApi.get<Paged<Organization>>('/organizations/', { params: { q: dq || undefined, page } })
      .then(r => { if (active) { setData(r.data); setError('') } })
      .catch(() => { if (active) setError('Organizations could not be loaded. Refresh the page to try again.') })
    return () => { active = false }
  }, [dq, page, reload])

  return <>
    <h1 className="ad-h1">Organizations</h1>
    <p className="ad-muted">College and corporate partners. Each organization's learners and reports are visible only to Coding Hub admins and that organization's admins.</p>
    {canCreate && <CreateOrganization onCreated={organization => { setNotice(`${organization.name} added.`); setReload(n => n + 1) }} />}
    {notice && <p className="ad-notice ok" role="status">{notice}</p>}
    <div className="ad-filters">
      <input type="search" placeholder="Search by name or city…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search organizations" />
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    <div className="ad-tablewrap">
      <table className="ad-table">
        <thead><tr><th>Name</th><th>Type</th><th>City</th><th>Members</th><th>Status</th></tr></thead>
        <tbody>
          {data?.results.map(org => <tr key={org.id}>
            <td><Link to={`${root}/${org.id}`}>{org.name}</Link></td>
            <td>{KINDS[org.kind]}</td>
            <td>{org.city || '—'}</td>
            <td>{org.member_count} ({org.admin_count} admin{org.admin_count === 1 ? '' : 's'})</td>
            <td>{org.is_active ? 'Active' : <span className="ad-muted">Inactive</span>}</td>
          </tr>)}
          {data && data.results.length === 0 && <tr><td colSpan={5} className="ad-muted">{canCreate ? 'No organizations yet. Add the first one above.' : 'No organizations are assigned to your account.'}</td></tr>}
        </tbody>
      </table>
    </div>
    <Pager count={data?.count} page={page} setPage={setPage} />
  </>
}

function DetailsEditor({ organization, onSaved }: { organization: Organization; onSaved: (organization: Organization) => void }) {
  const [form, setForm] = useState(organization)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage(undefined)
    try {
      const { data } = await adminApi.patch<Organization>(`/organizations/${organization.id}/`, {
        name: form.name, kind: form.kind, city: form.city, contact_email: form.contact_email, is_active: form.is_active })
      onSaved(data)
      setMessage({ text: 'Details saved.' })
    } catch (failure) {
      setMessage({ text: firstError(failure, 'Details were not saved. Try again.'), error: true })
    } finally {
      setBusy(false)
    }
  }

  return <form className="ad-org-form" onSubmit={save}>
    <h2>Details</h2>
    <div className="ad-org-grid">
      <label>Name<input id="org-edit-name" required maxLength={160} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <label>Type<select id="org-edit-kind" value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as Organization['kind'] })}>
        <option value="college">College</option><option value="corporate">Corporate</option></select></label>
      <label>City<input id="org-edit-city" maxLength={80} value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
      <label>Contact email<input id="org-edit-email" type="email" value={form.contact_email} onChange={e => setForm({ ...form, contact_email: e.target.value })} /></label>
    </div>
    <label className="ad-org-check"><input id="org-edit-active" type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} />
      Active. Inactive organizations keep their records, and their admins lose access.</label>
    {message && <p className={message.error ? 'ad-error' : 'ad-notice ok'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    <button className="ad-btn ad-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
  </form>
}

function AddMember({ organizationId, platform, onAdded }: { organizationId: number; platform: boolean; onAdded: (member: Member) => void }) {
  const [identifier, setIdentifier] = useState('')
  const [role, setRole] = useState<Member['role']>('learner')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      onAdded((await adminApi.post<Member>(`/organizations/${organizationId}/members/`, { identifier, role })).data)
      setIdentifier('')
    } catch (failure) {
      setError(firstError(failure, 'The member was not added. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return <form className="ad-org-inline" onSubmit={submit}>
    <label>Add an existing account<input id="member-identifier" required placeholder="Email or username" value={identifier} onChange={e => setIdentifier(e.target.value)} /></label>
    {platform && <label>Role<select id="member-role" value={role} onChange={e => setRole(e.target.value as Member['role'])}>
      <option value="learner">Learner</option><option value="admin">Organization admin</option></select></label>}
    <button className="ad-btn ad-btn-primary" disabled={busy || !identifier.trim()}>{busy ? 'Adding…' : 'Add member'}</button>
    {error && <p className="ad-error" role="alert">{error}</p>}
  </form>
}

const ACCOUNT = { existing: 'Existing account', create: 'New account' }
const MEMBERSHIP = { add: 'Add', update: 'Change role', unchanged: 'Already a member' }
const ENROLLMENT = { grant: 'Grant access', unchanged: 'Already enrolled' }

function Import({ organizationId, platform, onImported }: { organizationId: number; platform: boolean; onImported: () => void }) {
  const [file, setFile] = useState<File>()
  const [result, setResult] = useState<ImportResult>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function send(apply: boolean) {
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    if (apply) body.append('apply', 'true')
    setBusy(true)
    setError('')
    try {
      const { data } = await adminApi.post<ImportResult>(`/organizations/${organizationId}/members/import/`, body)
      setResult(data)
      if (data.applied) onImported()
    } catch (failure) {
      const data = (failure as ApiFailure).response?.data as ImportResult | undefined
      if (data?.rows) setResult(data)
      else setError(firstError(failure, 'The file could not be checked. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([SAMPLE + '\n'], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'learners-template.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const summary = result?.summary
  return <section className="ad-org-form" aria-labelledby="import-heading">
    <h2 id="import-heading">Import learners from CSV</h2>
    <p className="ad-muted">Columns: <code>email</code> (required), <code>first_name</code>, <code>last_name</code>{platform && <>, <code>role</code> (learner or admin), <code>course</code> (course slug to grant access)</>}.
      Accounts that do not exist yet are created without a password; learners set one with <strong>Forgot password</strong> on the website. Up to 1,000 rows and 1 MB.</p>
    <div className="ad-org-inline">
      <label>CSV file<input id="import-file" type="file" accept=".csv,text/csv" onChange={e => { setFile(e.target.files?.[0]); setResult(undefined); setError('') }} /></label>
      <button type="button" className="ad-btn" onClick={() => void send(false)} disabled={!file || busy}>{busy && !result ? 'Checking…' : 'Preview import'}</button>
      <button type="button" className="ad-btn" onClick={downloadTemplate}>Download template</button>
    </div>
    {error && <p className="ad-error" role="alert">{error}</p>}
    {summary && <p className="ad-notice ok" role="status">Imported. {count(summary.accounts_created, 'account')} created,
      {' '}{count(summary.members_added, 'member')} added, {count(summary.members_updated, 'role')} changed,
      {' '}{count(summary.enrollments_granted, 'course enrollment')} granted.</p>}
    {result && !result.applied && <>
      <p role="status">{result.errors ? `${result.errors} of ${result.rows.length} rows need fixing. Correct the file and preview it again.`
        : `${result.rows.length} rows are ready. Nothing has changed yet.`}</p>
      <div className="ad-tablewrap">
        <table className="ad-table">
          <thead><tr><th>Row</th><th>Email</th><th>Name</th><th>Role</th><th>Account</th><th>Membership</th>{platform && <th>Course access</th>}<th>Problem</th></tr></thead>
          <tbody>{result.rows.map(row => <tr key={row.line} className={row.error ? 'ad-row-error' : undefined}>
            <td>{row.line}</td><td>{row.email}</td><td>{row.name || '—'}</td><td>{ROLE[row.role as Member['role']] ?? row.role}</td>
            <td>{row.account ? ACCOUNT[row.account] : '—'}</td><td>{row.membership ? MEMBERSHIP[row.membership] : '—'}</td>
            {platform && <td>{row.enrollment ? `${ENROLLMENT[row.enrollment]} (${row.course})` : '—'}</td>}
            <td>{row.error || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <button type="button" className="ad-btn ad-btn-primary" disabled={busy || result.errors > 0} onClick={() => void send(true)}>
        {busy ? 'Importing…' : `Import ${result.rows.length} rows`}</button>
    </>}
  </section>
}

export function OrganizationDetail({ platform, root }: { platform: boolean; root: string }) {
  const { id = '' } = useParams()
  const [organization, setOrganization] = useState<Organization>()
  const [loadError, setLoadError] = useState('')
  const [members, setMembers] = useState<Paged<Member> | null>(null)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState<number>()
  const dq = useDebounced(q)

  useEffect(() => {
    let active = true
    adminApi.get<Organization>(`/organizations/${id}/`).then(r => { if (active) setOrganization(r.data) })
      .catch(() => { if (active) setLoadError('This organization is not available to your account.') })
    return () => { active = false }
  }, [id, reload])
  useEffect(() => setPage(1), [dq])
  useEffect(() => {
    let active = true
    adminApi.get<Paged<Member>>(`/organizations/${id}/members/`, { params: { q: dq || undefined, page } })
      .then(r => { if (active) setMembers(r.data) }).catch(() => undefined)
    return () => { active = false }
  }, [id, dq, page, reload])

  async function removeMember(member: Member) {
    try {
      await adminApi.delete(`/organizations/${id}/members/${member.id}/`)
      setNotice(`${member.username} removed from the organization.`)
      setConfirm(undefined)
      setReload(n => n + 1)
    } catch (failure) {
      setNotice(firstError(failure, 'The member was not removed.'))
    }
  }

  if (loadError) return <><p className="ad-error" role="alert">{loadError}</p><Link to={root}>Back to organizations</Link></>
  if (!organization) return <p role="status">Loading organization…</p>
  return <>
    <p><Link to={root}>← Organizations</Link></p>
    <h1 className="ad-h1">{organization.name}</h1>
    <p className="ad-muted">{KINDS[organization.kind]}{organization.city && ` · ${organization.city}`} · {organization.is_active ? 'Active' : 'Inactive'} · added {when(organization.created_at)}</p>
    {platform && <DetailsEditor key={organization.id} organization={organization} onSaved={setOrganization} />}

    <section className="ad-org-form" aria-labelledby="members-heading">
      <h2 id="members-heading">Members</h2>
      <AddMember organizationId={organization.id} platform={platform} onAdded={member => { setNotice(`${member.username} added.`); setReload(n => n + 1) }} />
      {notice && <p className="ad-notice ok" role="status">{notice}</p>}
      <div className="ad-filters">
        <input type="search" placeholder="Search members…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search members" />
      </div>
      <div className="ad-tablewrap">
        <table className="ad-table">
          <thead><tr><th>Username</th><th>Name</th><th>Email</th><th>Role</th><th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {members?.results.map(member => <Fragment key={member.id}>
              <tr>
                <td>{member.username}</td><td>{member.name || '—'}</td><td>{member.email || '—'}</td><td>{ROLE[member.role]}</td>
                <td className="nowrap">{when(member.created_at)}</td>
                <td className="nowrap">{(platform || member.role === 'learner') && (confirm === member.id
                  ? <><button type="button" className="ad-btn ad-btn-danger" onClick={() => void removeMember(member)}>Confirm removal</button>
                    {' '}<button type="button" className="ad-btn" onClick={() => setConfirm(undefined)}>Cancel</button></>
                  : <button type="button" className="ad-btn" onClick={() => setConfirm(member.id)}>Remove</button>)}</td>
              </tr>
            </Fragment>)}
            {members && members.results.length === 0 && <tr><td colSpan={6} className="ad-muted">No members match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager count={members?.count} page={page} setPage={setPage} />
    </section>
    <Import organizationId={organization.id} platform={platform} onImported={() => setReload(n => n + 1)} />
  </>
}
