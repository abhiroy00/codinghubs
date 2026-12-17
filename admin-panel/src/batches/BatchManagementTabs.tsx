import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { workspaceApi, type Paged } from '../api'
import './batch-workspace.css'

type Tab = 'batches' | 'classrooms' | 'allocations' | 'sessions'
type Row = Record<string, string | number | boolean | null>
interface Batch extends Row { id: number; name: string; course: number; course_title: string; mode: 'online' | 'offline'; classroom: number | null; classroom_name: string | null; trainer: number; trainer_name: string; is_active: boolean }
interface Classroom extends Row { id: number; name: string; address: string; is_active: boolean }
interface Allocation extends Row { id: number; batch: number; batch_name: string; enrollment: number; student_name: string; username: string; course_title: string; starts_at: string; ends_at: string | null }
interface Session extends Row { id: number; batch: number; batch_name: string; mode: string; title: string; starts_at: string; ends_at: string; join_url: string; cancelled: boolean }
interface Choice { id: number; name: string; username?: string; student_name?: string; course_title?: string; address?: string; is_active?: boolean }
interface Options { courses: Choice[]; educators: Choice[]; classrooms: Choice[]; eligible_enrollments: Choice[] }

const base = '/workspace/manage'
const tabs: { id: Tab; label: string; endpoint: string }[] = [
  { id: 'batches', label: 'Manage Batches', endpoint: `${base}/batches/` },
  { id: 'classrooms', label: 'Classrooms', endpoint: `${base}/classrooms/` },
  { id: 'allocations', label: 'Student Allocations', endpoint: `${base}/allocations/` },
  { id: 'sessions', label: 'Schedule Classes', endpoint: `${base}/sessions/` },
]

function getError(error: unknown) {
  const response = (error as { response?: { data?: unknown; status?: number } }).response
  const body = response?.data
  if (typeof body === 'string') return body
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>
    if (typeof record.detail === 'string') return record.detail
    return Object.entries(record).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`).join(' · ')
  }
  return response?.status === 403 ? 'Your account does not have permission for this action.' : 'Could not complete this action. Please check the form and try again.'
}

function localDateTime(iso?: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function serverDateTime(value: string) { return value ? new Date(value).toISOString() : null }

function useList<T>(path: string) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<{ key: string; data?: Paged<T>; error?: string }>()
  const key = `${path}:${version}`
  useEffect(() => {
    let current = true
    workspaceApi.get<Paged<T>>(path).then(({ data }) => { if (current) setState({ key, data }) })
      .catch(error => { if (current) setState({ key, error: getError(error) }) })
    return () => { current = false }
  }, [path, key])
  return { data: state?.key === key ? state.data : undefined, error: state?.key === key ? state.error : undefined, loading: state?.key !== key, reload: () => setVersion(value => value + 1) }
}

function useOptions(course?: string) {
  const [options, setOptions] = useState<Options>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let current = true
    setOptions(undefined)
    setError('')
    const query = course ? `?course=${encodeURIComponent(course)}` : ''
    workspaceApi.get<Options>(`${base}/options/${query}`).then(({ data }) => { if (current) { setOptions(data); setError('') } })
      .catch(reason => { if (current) setError(getError(reason)) })
    return () => { current = false }
  }, [course, version])
  return { options, error, reload: () => setVersion(value => value + 1) }
}

function Select({ label, name, value, options, onChange, required = true, disabled = false }: {
  label: string; name: string; value: string; options: { value: string; label: string }[]; onChange: (name: string, value: string) => void; required?: boolean; disabled?: boolean
}) {
  return <label className="bw-field">{label}<select className="ad-input" name={name} value={value} required={required} disabled={disabled} onChange={event => onChange(name, event.target.value)}>
    <option value="">Choose {label.toLowerCase()}</option>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
  </select></label>
}

function TextField({ label, name, value, onChange, type = 'text', required = true, disabled = false }: {
  label: string; name: string; value: string; onChange: (name: string, value: string) => void; type?: string; required?: boolean; disabled?: boolean
}) {
  return <label className="bw-field">{label}<input className="ad-input" name={name} type={type} value={value} required={required} disabled={disabled} onChange={event => onChange(name, event.target.value)} /></label>
}

export function BatchManagementTabs() {
  const [tab, setTab] = useState<Tab>('batches')
  const [draft, setDraft] = useState<Row>({})
  const [editing, setEditing] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean }>()
  const [allocationCourse, setAllocationCourse] = useState('')
  const optionsState = useOptions(allocationCourse)
  const batches = useList<Batch>(tabs[0].endpoint)
  const classrooms = useList<Classroom>(tabs[1].endpoint)
  const allocations = useList<Allocation>(tabs[2].endpoint)
  const sessions = useList<Session>(tabs[3].endpoint)
  const currentList = useMemo(() => ({ batches, classrooms, allocations, sessions })[tab], [tab, batches, classrooms, allocations, sessions])
  const options = optionsState.options

  function setField(name: string, value: string | boolean) {
    setDraft(previous => ({ ...previous, [name]: value }))
    if (name === 'course' && tab === 'allocations') setAllocationCourse(String(value))
  }

  function beginEdit(row: Row) {
    setEditing(Number(row.id))
    setDraft({ ...row,
      starts_at: tab === 'allocations' || tab === 'sessions' ? localDateTime(String(row.starts_at)) : row.starts_at,
      ends_at: tab === 'allocations' || tab === 'sessions' ? localDateTime(String(row.ends_at ?? '')) : row.ends_at,
    })
    if (tab === 'allocations') setAllocationCourse(String(row.batch ? batches.data?.results.find(batch => batch.id === row.batch)?.course : ''))
    setMessage(undefined)
  }

  function startCreate() {
    setEditing(null)
    setDraft(tab === 'batches' ? { mode: 'online', is_active: true } : tab === 'classrooms' ? { is_active: true } : tab === 'sessions' ? { cancelled: false } : {})
    setAllocationCourse('')
    setMessage(undefined)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setMessage(undefined)
    const fields: Row = { ...draft }
    delete fields.id
    for (const key of ['course_title', 'trainer_name', 'classroom_name', 'batch_name', 'student_name', 'username', 'course_title']) delete fields[key]
    if (tab === 'batches' && fields.mode === 'online') fields.classroom = null
    if (tab === 'allocations' || tab === 'sessions') {
      fields.starts_at = serverDateTime(String(fields.starts_at ?? ''))
      fields.ends_at = serverDateTime(String(fields.ends_at ?? ''))
    }
    const endpoint = tabs.find(item => item.id === tab)!.endpoint
    try {
      if (editing) await workspaceApi.patch(`${endpoint}${editing}/`, fields)
      else await workspaceApi.post(endpoint, fields)
      setMessage({ text: `${tabs.find(item => item.id === tab)!.label.replace('Manage ', '')} ${editing ? 'updated' : 'created'} successfully.`, error: false })
      setEditing(null)
      setDraft({})
      currentList.reload()
      optionsState.reload()
    } catch (error) {
      setMessage({ text: getError(error), error: true })
    } finally { setSaving(false) }
  }

  return <section className="bw-management" aria-label="Batch and class management">
    <nav className="bw-tabs" role="tablist" aria-label="Batch management">
      {tabs.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`ad-btn${tab === item.id ? ' is-active' : ''}`}
        onClick={() => { setTab(item.id); setDraft({}); setEditing(null); setMessage(undefined) }}>{item.label}</button>)}
    </nav>
    <div className="bw-management-heading"><div><h2>{tabs.find(item => item.id === tab)!.label}</h2><p>Manage real batches, rooms, eligible student enrollments, and class schedules.</p></div>
      {!editing && <button type="button" className="ad-btn ad-btn-primary" onClick={startCreate}>Create {tab === 'batches' ? 'batch' : tab === 'classrooms' ? 'classroom' : tab === 'allocations' ? 'allocation' : 'class'}</button>}
    </div>
    {optionsState.error && <p className="ad-error" role="alert">{optionsState.error}</p>}
    {message && <p className={message.error ? 'ad-error' : 'ad-notice'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {(editing !== null || Object.keys(draft).length > 0) && <form className="bw-form ad-panel" onSubmit={event => void submit(event)}>
      {tab === 'batches' && <>
        <TextField label="Batch name" name="name" value={String(draft.name ?? '')} onChange={setField} />
        <Select label="Course" name="course" value={String(draft.course ?? '')} options={(options?.courses ?? []).map(item => ({ value: String(item.id), label: item.name }))} onChange={setField} />
        <Select label="Educator" name="trainer" value={String(draft.trainer ?? '')} options={(options?.educators ?? []).map(item => ({ value: String(item.id), label: `${item.name} (@${item.username})` }))} onChange={setField} />
        <Select label="Delivery mode" name="mode" value={String(draft.mode ?? 'online')} options={[{ value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }]} onChange={setField} />
        {draft.mode === 'offline' && <Select label="Classroom" name="classroom" value={String(draft.classroom ?? '')} options={(options?.classrooms ?? []).filter(item => item.is_active || item.id === draft.classroom).map(item => ({ value: String(item.id), label: item.name }))} onChange={setField} />}
        <label className="bw-check"><input type="checkbox" checked={draft.is_active !== false} onChange={event => setField('is_active', event.target.checked)} /> Active batch</label>
      </>}
      {tab === 'classrooms' && <>
        <TextField label="Classroom name" name="name" value={String(draft.name ?? '')} onChange={setField} />
        <label className="bw-field bw-field-wide">Address<textarea className="ad-input" name="address" value={String(draft.address ?? '')} required onChange={event => setField('address', event.target.value)} /></label>
        <label className="bw-check"><input type="checkbox" checked={draft.is_active !== false} onChange={event => setField('is_active', event.target.checked)} /> Active classroom</label>
      </>}
      {tab === 'allocations' && <>
        {editing ? <p className="bw-allocation-summary">{String(draft.student_name ?? draft.username)} · {String(draft.batch_name)} · allocation start is fixed</p> : <>
          <Select label="Batch" name="batch" value={String(draft.batch ?? '')} options={(batches.data?.results ?? []).filter(item => item.is_active).map(item => ({ value: String(item.id), label: `${item.name} · ${item.course_title}` }))} onChange={(name, value) => { setField(name, value); const batch = batches.data?.results.find(item => String(item.id) === value); setAllocationCourse(String(batch?.course ?? '')); if (!editing) setDraft(previous => ({ ...previous, enrollment: '' })) }} />
          <Select label="Eligible student enrollment" name="enrollment" value={String(draft.enrollment ?? '')} options={(options?.eligible_enrollments ?? []).map(item => ({ value: String(item.id), label: `${item.student_name} (@${item.username}) · ${item.course_title}` }))} onChange={setField} />
          <TextField label="Starts at (local time)" name="starts_at" type="datetime-local" value={String(draft.starts_at ?? '')} onChange={setField} />
        </>}
        <TextField label="Ends at (optional)" name="ends_at" type="datetime-local" required={false} value={String(draft.ends_at ?? '')} onChange={setField} />
      </>}
      {tab === 'sessions' && <>
        <Select label="Batch" name="batch" value={String(draft.batch ?? '')} options={(batches.data?.results ?? []).filter(item => item.is_active || String(item.id) === String(draft.batch)).map(item => ({ value: String(item.id), label: `${item.name} · ${item.course_title} · ${item.mode}` }))} disabled={editing !== null} onChange={setField} />
        <TextField label="Class title" name="title" value={String(draft.title ?? '')} onChange={setField} />
        <TextField label="Starts at (local time)" name="starts_at" type="datetime-local" value={String(draft.starts_at ?? '')} onChange={setField} />
        <TextField label="Ends at (local time)" name="ends_at" type="datetime-local" value={String(draft.ends_at ?? '')} onChange={setField} />
        {batches.data?.results.find(item => String(item.id) === String(draft.batch))?.mode === 'online' && <TextField label="HTTPS meeting link (optional)" name="join_url" type="url" required={false} value={String(draft.join_url ?? '')} onChange={setField} />}
        <label className="bw-check"><input type="checkbox" checked={Boolean(draft.cancelled)} onChange={event => setField('cancelled', event.target.checked)} /> Cancelled</label>
      </>}
      <div className="bw-actions"><button className="ad-btn ad-btn-primary" disabled={saving || optionsState.error !== '' && !options}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}</button>
        <button type="button" className="ad-btn" disabled={saving} onClick={() => { setDraft({}); setEditing(null); setMessage(undefined) }}>Cancel</button></div>
    </form>}
    <div className="bw-manage-list">
      {currentList.loading && <p role="status">Loading records…</p>}
      {currentList.error && <div className="ad-error"><p role="alert">{currentList.error}</p><button className="ad-btn" onClick={currentList.reload}>Try again</button></div>}
      {currentList.data?.results.length === 0 && <p className="ad-panel">No records yet. Create one using the button above.</p>}
      {tab === 'batches' && (batches.data?.results ?? []).map(batch => <article className="bw-manage-row ad-panel" key={batch.id}>
        <div><h3>{batch.name}</h3><p>{batch.course_title} · {batch.mode} · {batch.is_active ? 'Active' : 'Archived'}</p><p>{batch.trainer_name}{batch.classroom_name ? ` · ${batch.classroom_name}` : ''}</p></div>
        <div className="bw-actions"><Link className="ad-btn" to={`/batches/${batch.id}`}>View timetable</Link><button className="ad-btn" onClick={() => beginEdit(batch)}>Edit</button></div>
      </article>)}
      {tab === 'classrooms' && (classrooms.data?.results ?? []).map(room => <article className="bw-manage-row ad-panel" key={room.id}>
        <div><h3>{room.name}</h3><p>{room.address}</p><p>{room.is_active ? 'Active' : 'Inactive'}</p></div><button className="ad-btn" onClick={() => beginEdit(room)}>Edit</button>
      </article>)}
      {tab === 'allocations' && (allocations.data?.results ?? []).map(allocation => <article className="bw-manage-row ad-panel" key={allocation.id}>
        <div><h3>{allocation.student_name} <span className="bw-muted">@{allocation.username}</span></h3><p>{allocation.batch_name} · {allocation.course_title}</p><p>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(allocation.starts_at))}{allocation.ends_at ? ` – ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(allocation.ends_at))}` : ' · Ongoing'}</p></div><button className="ad-btn" onClick={() => beginEdit(allocation)}>Edit</button>
      </article>)}
      {tab === 'sessions' && (sessions.data?.results ?? []).map(session => <article className="bw-manage-row ad-panel" key={session.id}>
        <div><h3>{session.title}</h3><p>{session.batch_name} · {session.mode}{session.cancelled ? ' · Cancelled' : ''}</p><p>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(session.starts_at))} – {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(session.ends_at))}</p></div><div className="bw-actions"><Link className="ad-btn" to={`/batches/${session.batch}/sessions/${session.id}`}>Roster</Link><button className="ad-btn" onClick={() => beginEdit(session)}>Edit</button></div>
      </article>)}
    </div>
  </section>
}
