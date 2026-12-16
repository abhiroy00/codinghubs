import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { formatVideoTime, type VideoCourseRef } from './video-learning'

type Tab = 'all' | 'notes' | 'bookmarks' | 'starred' | 'revision' | 'trash'
type NotebookKind = 'note' | 'video_bookmark' | 'lesson_bookmark'
interface NotebookItem {
  id: number; kind: NotebookKind; title: string; content: string; content_format: 'plain' | 'html'; description?: string
  created_at: string; updated_at: string; deleted_at: string | null; document_version: number
  is_starred: boolean; revision_status: 'none' | 'to_revise' | 'revised'; timestamp_seconds: number | null
  course: VideoCourseRef | null; module: { id: number; number: number; title: string } | null
  lesson: { slug: string; title: string } | null; video: { id: number; title: string; duration_seconds: number; position: number } | null
  source_url: string | null
}
interface NotebookPage { count: number; next: string | null; previous: string | null; results: NotebookItem[] }
interface CourseOption { slug: string; title: string; can_study?: boolean }
interface ModuleOption { id: number; title: string; chapters: { concepts: { slug: string; title: string; available: boolean }[] }[] }

const tabs: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'notes', label: 'My Notes' }, { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'starred', label: 'Starred' }, { id: 'revision', label: 'Revision' },
]
const itemKey = (item: NotebookItem) => `${item.kind}:${item.id}`
function getError(error: unknown) { return (error as { response?: { data?: { detail?: string } } }).response?.data?.detail || 'Could not save this change. Check your connection and retry.' }
function prettyDate(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) }
function plainPreview(item: NotebookItem) {
  if (item.kind !== 'note') return item.description || ''
  if (item.content_format === 'plain') return item.content || ''
  const element = document.createElement('div'); element.innerHTML = item.content || ''; return element.textContent || ''
}
function plainHtml(value: string) { return value.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]!).replace(/\n/g, '<br>') }

function printable(title: string, items: NotebookItem[], target?: Window | null) {
  const page = target ?? window.open('', '_blank')
  if (!page) throw new Error('Allow pop-ups to export your notebook.')
  const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
  const body = items.map(item => `<article><h2>${esc(item.title)}</h2><p class="meta">${esc(item.course?.title || 'Personal note')}${item.module ? ` · ${esc(item.module.title)}` : ''}${item.lesson ? ` · ${esc(item.lesson.title)}` : ''}${item.video && item.timestamp_seconds !== null ? ` · ${esc(formatVideoTime(item.timestamp_seconds))}` : ''}</p><p>${esc(plainPreview(item)).replace(/\n/g, '<br>')}</p></article>`).join('')
  page.document.open(); page.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{max-width:800px;margin:36px auto;padding:0 24px;font:15px/1.7 Arial;color:#172033}h1{color:#153b73}article{padding:16px 0;border-bottom:1px solid #dbe3ef;break-inside:avoid}.meta{color:#53637c;font-size:12px}@media print{body{margin:0 auto;padding:0 12mm}}</style></head><body><h1>${esc(title)}</h1><p class="meta">Coding Hub My Notebook · ${items.length} items</p>${body || '<p>No notes to export.</p>'}</body></html>`); page.document.close(); page.focus(); window.setTimeout(() => page.print(), 150)
}

export function MyLearningNotebook({ initialTab }: { initialTab?: Tab }) {
  const location = useLocation()
  const [tab, setTab] = useState<Tab>(initialTab || (location.pathname.endsWith('/bookmarks') ? 'bookmarks' : 'all'))
  const [search, setSearch] = useState('')
  const [course, setCourse] = useState('')
  const [module, setModule] = useState('')
  const [lesson, setLesson] = useState('')
  const [ordering, setOrdering] = useState<'latest' | 'oldest' | 'created' | 'title'>('latest')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<NotebookItem[]>([])
  const [count, setCount] = useState(0)
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [selected, setSelected] = useState<NotebookItem | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [createCourse, setCreateCourse] = useState('')
  const [createModule, setCreateModule] = useState('')
  const [createLesson, setCreateLesson] = useState('')
  const [createModules, setCreateModules] = useState<ModuleOption[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [creating, setCreating] = useState(false)
  const editorRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef<number | undefined>(undefined)
  const busySave = useRef(false)
  const latestDraft = useRef<{ title: string; content: string } | null>(null)

  useEffect(() => { setTab(initialTab || (location.pathname.endsWith('/bookmarks') ? 'bookmarks' : 'all')); setPage(1) }, [initialTab, location.pathname])
  useEffect(() => {
    let active = true
    api.get<CourseOption[]>('/learning/courses/?student=1').then(({ data }) => { if (active) setCourses(data.filter(row => row.can_study)) }).catch(() => undefined)
    return () => { active = false }
  }, [])
  useEffect(() => {
    let active = true
    if (!createCourse) { setCreateModules([]); return () => { active = false } }
    api.get<ModuleOption[]>(`/learning/curriculum/?course=${encodeURIComponent(createCourse)}`).then(({ data }) => { if (active) setCreateModules(data) }).catch(() => { if (active) setCreateModules([]) })
    return () => { active = false }
  }, [createCourse])
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const { data } = await api.get<NotebookPage>('/learning/notebook/', { params: { tab, q: search || undefined, course: course || undefined, module: module || undefined, lesson: lesson || undefined, ordering, page, page_size: 30 } })
      setRows(data.results); setCount(data.count)
      setSelected(current => current ? data.results.find(item => itemKey(item) === itemKey(current)) || null : null)
    } catch (failure) { setError(getError(failure)) }
    finally { setLoading(false) }
  }, [tab, search, course, module, lesson, ordering, page])
  useEffect(() => { const timer = window.setTimeout(() => { void load() }, 180); return () => window.clearTimeout(timer) }, [load])
  useEffect(() => () => { if (saveTimer.current) window.clearTimeout(saveTimer.current) }, [])
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setFullscreen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])
  const selectedKey = selected ? itemKey(selected) : ''
  useEffect(() => {
    if (!selected || selected.kind !== 'note' || !editorRef.current) return
    editorRef.current.innerHTML = selected.content_format === 'html'
      ? selected.content
      : plainHtml(selected.content)
  }, [selectedKey])

  const courseOptions = useMemo(() => courses.length ? courses : [...new Map(rows.flatMap(row => row.course ? [[row.course.slug, row.course] as const] : [])).values()], [courses, rows])
  const modules = useMemo(() => [...new Map(rows.flatMap(row => row.module ? [[String(row.module.id), row.module] as const] : [])).values()], [rows])
  const lessons = useMemo(() => [...new Map(rows.flatMap(row => row.video ? [[String(row.video.id), { id: String(row.video.id), title: row.video.title }] as const] : row.lesson ? [[row.lesson.slug, { id: row.lesson.slug, title: row.lesson.title }] as const] : [])).values()], [rows])

  function select(item: NotebookItem) {
    setSelected(item); setTitle(item.title); setDescription(item.description || ''); setContent(item.content_format === 'html' ? item.content : item.content.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]!).replace(/\n/g, '<br>'))
    setStatus(''); setError(''); setConflict(false)
  }

  const saveDraft = useCallback(async (draft: { title: string; content: string }, item = selected) => {
    if (!item || item.kind !== 'note') return
    if (busySave.current) { latestDraft.current = draft; return }
    busySave.current = true; setSaving(true); setStatus('Saving…'); setError('')
    let savedItem: NotebookItem | null = null
    setConflict(false)
    try {
      const { data } = await api.patch<NotebookItem>(`/learning/notebook/items/note/${item.id}/`, { title: draft.title, content: draft.content, content_format: 'html', document_version: item.document_version })
      savedItem = data
      setSelected(current => current && itemKey(current) === itemKey(item) ? data : current)
      setRows(current => current.map(row => itemKey(row) === itemKey(data) ? data : row))
      setStatus('All changes saved')
    } catch (failure) {
      setError(getError(failure)); setStatus('Save failed — retry by editing again')
      setConflict((failure as { response?: { status?: number } }).response?.status === 409)
      latestDraft.current = draft
    } finally {
      busySave.current = false; setSaving(false)
      const next = latestDraft.current; latestDraft.current = null
      if (savedItem && next && (next.title !== draft.title || next.content !== draft.content)) window.setTimeout(() => void saveDraft(next, savedItem!), 0)
    }
  }, [selected])

  async function resolveConflict(useLocal: boolean) {
    if (!selected || selected.kind !== 'note') return
    try {
      const { data } = await api.get<NotebookItem>(`/learning/notebook/items/note/${selected.id}/`)
      if (useLocal) { await saveDraft({ title, content: editorRef.current?.innerHTML || content }, data); return }
      setSelected(data); setTitle(data.title); setContent(data.content)
      if (editorRef.current) editorRef.current.innerHTML = data.content_format === 'html' ? data.content : plainHtml(data.content)
      latestDraft.current = null; setConflict(false); setError(''); setStatus('Loaded the latest saved version')
    } catch (failure) { setError(getError(failure)) }
  }

  function queueSave(nextTitle: string, nextContent: string) {
    setTitle(nextTitle); setContent(nextContent)
    if (!selected || selected.kind !== 'note') return
    latestDraft.current = { title: nextTitle, content: nextContent }
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => { latestDraft.current = null; void saveDraft({ title: nextTitle, content: nextContent }, selected) }, 950)
    setStatus('Unsaved changes')
  }

  async function createNote(event?: FormEvent) {
    event?.preventDefault(); if (creating) return
    setCreating(true); setError(''); setStatus('Creating note…')
    try {
      const client_key = crypto.randomUUID()
      const { data } = await api.post<NotebookItem>('/learning/notebook/', { title: 'Untitled note', content: '', content_format: 'html', course: createCourse || undefined, module: createModule ? Number(createModule) : undefined, lesson: createLesson || undefined, client_key })
      setTab('notes'); setPage(1); setSelected(data); setTitle(data.title); setContent(''); setCreateCourse(''); setCreateModule(''); setCreateLesson(''); setCreateOpen(false); setStatus('New note created');
      if (editorRef.current) editorRef.current.innerHTML = ''
      setRows(current => [data, ...current.filter(item => itemKey(item) !== itemKey(data))]); setCount(value => value + 1)
    } catch (failure) { setError(getError(failure)); setStatus('') }
    finally { setCreating(false) }
  }

  async function changeItem(item: NotebookItem, changes: Record<string, unknown>) {
    setError('')
    try {
      const { data } = await api.patch<NotebookItem>(`/learning/notebook/items/${item.kind}/${item.id}/`, { ...changes, document_version: item.document_version })
      setRows(current => current.map(row => itemKey(row) === itemKey(data) ? data : row)); setSelected(current => current && itemKey(current) === itemKey(data) ? data : current); setStatus('Saved');
    } catch (failure) { setError(getError(failure)) }
  }
  async function removeItem(item: NotebookItem) {
    if (!window.confirm('Move this item to Trash? You can restore it later.')) return
    try { await api.delete(`/learning/notebook/items/${item.kind}/${item.id}/`); setSelected(null); setStatus('Moved to Trash'); await load() }
    catch (failure) { setError(getError(failure)) }
  }
  async function restoreItem(item: NotebookItem) {
    try { await api.post(`/learning/notebook/items/${item.kind}/${item.id}/`, { action: 'restore' }); setStatus('Item restored'); await load() }
    catch (failure) { setError(getError(failure)) }
  }
  function format(command: string, value?: string) { editorRef.current?.focus(); document.execCommand(command, false, value); if (editorRef.current) queueSave(title, editorRef.current.innerHTML) }
  function addLink() { const url = window.prompt('Paste a web link'); if (url && /^https?:\/\//i.test(url)) format('createLink', url) }
  function insertHtml(html: string) { editorRef.current?.focus(); document.execCommand('insertHTML', false, html); if (editorRef.current) queueSave(title, editorRef.current.innerHTML) }
  async function exportNotes(exportTitle: string, extra: Record<string, string> = {}) {
    const popup = window.open('', '_blank')
    if (!popup) { setError('Allow pop-ups to export your notebook.'); return }
    try {
      const filters = { tab: 'notes', q: search || undefined, course: course || undefined, module: module || undefined, lesson: lesson || undefined, ordering, ...extra }
      const all: NotebookItem[] = []
      let currentPage = 1; let total = 0
      do {
        const { data } = await api.get<NotebookPage>('/learning/notebook/', { params: { ...filters, page: currentPage, page_size: 100 } })
        all.push(...data.results); total = data.count; currentPage += 1
      } while (all.length < total && currentPage < 1000)
      printable(exportTitle, all, popup)
    } catch (failure) { popup.close(); setError(getError(failure)) }
  }

  const visibleTabs = tab === 'trash' ? [...tabs, { id: 'trash' as const, label: 'Trash' }] : tabs
  const grouped = useMemo(() => {
    const groups = new Map<string, NotebookItem[]>()
    rows.forEach(row => { const key = row.course?.title || 'Personal notes'; groups.set(key, [...(groups.get(key) || []), row]) })
    return [...groups.entries()]
  }, [rows])

  return <main className="lp-page lp-notebook-workspace">
    <div className="lp-heading lp-notebook-heading"><div><p className="lp-eyebrow">YOUR LEARNING</p><h1>My Notebook</h1><p className="lp-muted">Your notes and saved learning moments, together in one private space.</p></div>
      <div className="lp-notebook-heading-actions"><details className="lp-export-menu"><summary className="lp-button lp-secondary">Export ▾</summary><div role="menu"><button role="menuitem" onClick={() => void exportNotes('My Notebook')}>Export all notes / current filters</button><button role="menuitem" disabled={!course} onClick={() => void exportNotes('Course notes', { course })}>Export selected course</button><button role="menuitem" disabled={!lesson} onClick={() => void exportNotes('Lesson notes', { lesson })}>Export selected lesson</button></div></details>
        <button type="button" className="lp-button" onClick={() => setCreateOpen(value => !value)} aria-expanded={createOpen}>＋ New note</button></div></div>
    {createOpen && <form className="lp-notebook-create" onSubmit={event => void createNote(event)}>
      <strong>Start a note</strong><label>Save in<select value={createCourse} onChange={event => { setCreateCourse(event.target.value); setCreateModule(''); setCreateLesson('') }}><option value="">Personal notes</option>{courseOptions.map(row => <option key={row.slug} value={row.slug}>{row.title}</option>)}</select></label>
      {createCourse && <label>Module<select value={createModule} onChange={event => { setCreateModule(event.target.value); setCreateLesson('') }}><option value="">Course note</option>{createModules.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
      {createModule && <label>Lesson<select value={createLesson} onChange={event => setCreateLesson(event.target.value)}><option value="">Module note</option>{createModules.find(item => item.id === Number(createModule))?.chapters.flatMap(chapter => chapter.concepts.filter(concept => concept.available).map(concept => <option key={concept.slug} value={concept.slug}>{concept.title}</option>))}</select></label>}
      <button className="lp-button" disabled={creating}>{creating ? 'Creating…' : 'Create note'}</button><button className="lp-button lp-secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</button>
    </form>}
    {error && <p className="lp-tool-error" role="alert">{error} <button type="button" onClick={() => void load()}>Retry</button>{conflict && selected?.kind === 'note' && <><button type="button" onClick={() => void resolveConflict(false)}>Load latest version</button><button type="button" onClick={() => void resolveConflict(true)}>Keep my draft</button></>}</p>}
    {status && <p className="lp-tool-status" role="status">{status}</p>}
    <nav className="lp-notebook-tabs" aria-label="Notebook sections">{visibleTabs.map(item => <button type="button" key={item.id} aria-current={tab === item.id ? 'page' : undefined} onClick={() => { setTab(item.id); setPage(1); setSelected(null) }}>{item.label}{item.id === tab && <span>{count}</span>}</button>)}{tab !== 'trash' && <button className="lp-notebook-trash-link" type="button" onClick={() => { setTab('trash'); setPage(1); setSelected(null) }}>Trash</button>}</nav>
    <section className="lp-notebook-filters" aria-label="Filter notebook items">
      <label className="lp-notebook-search"><span className="sr-only">Search notebook</span><span aria-hidden="true">⌕</span><input type="search" value={search} placeholder="Search notes, lessons, and bookmarks" onChange={event => { setSearch(event.target.value); setPage(1) }} /></label>
      <label><span className="sr-only">Course</span><select value={course} onChange={event => { setCourse(event.target.value); setModule(''); setLesson(''); setPage(1) }}><option value="">All courses</option>{courseOptions.map(row => <option key={row.slug} value={row.slug}>{row.title}</option>)}</select></label>
      <label><span className="sr-only">Module</span><select value={module} onChange={event => { setModule(event.target.value); setPage(1) }}><option value="">All modules</option>{modules.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
      <label><span className="sr-only">Lesson</span><select value={lesson} onChange={event => { setLesson(event.target.value); setPage(1) }}><option value="">All lessons</option>{lessons.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}</select></label>
      <label><span className="sr-only">Sort</span><select value={ordering} onChange={event => setOrdering(event.target.value as typeof ordering)}><option value="latest">Last edited</option><option value="created">Recently created</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option></select></label>
    </section>
    <div className="lp-notebook-layout">
      <aside className="lp-notebook-list-panel" aria-label="Notebook items">
        <div className="lp-notebook-list-head"><strong>{count} {count === 1 ? 'item' : 'items'}</strong><span>{tab === 'all' ? 'All learning' : tabs.find(item => item.id === tab)?.label || 'Trash'}</span></div>
        {loading ? <div className="lp-notebook-skeleton" role="status" aria-label="Loading notebook"><i /><i /><i /><i /></div> : grouped.length ? grouped.map(([group, items]) => <section className="lp-notebook-group" key={group}><h2>{group}</h2>{items.map(item => <button className="lp-notebook-row" type="button" key={itemKey(item)} aria-current={selected && itemKey(selected) === itemKey(item) ? 'true' : undefined} onClick={() => select(item)}>
          <span className="lp-notebook-row-top"><strong>{item.title || item.video?.title || 'Saved lesson'}</strong>{item.is_starred && <span aria-label="Starred">★</span>}</span>
          <span className="lp-notebook-row-preview">{plainPreview(item).slice(0, 105) || item.description || item.video?.title || item.lesson?.title || 'No preview yet'}</span>
          <span className="lp-notebook-row-meta">{item.kind === 'note' ? 'Note' : item.kind === 'video_bookmark' ? 'Video bookmark' : 'Lesson bookmark'}{item.timestamp_seconds !== null && <> · {formatVideoTime(item.timestamp_seconds)}</>} · {prettyDate(item.updated_at)}</span>
        </button>)}</section>) : <div className="lp-notebook-empty"><strong>{error ? 'Notebook could not load' : 'Nothing here yet'}</strong><p>{tab === 'bookmarks' ? 'Save a video moment or a written lesson to find it here.' : 'Create a note, or save a useful moment while learning.'}</p>{tab !== 'trash' && <button type="button" className="lp-button lp-secondary" onClick={() => void createNote()}>Create a note</button>}</div>}
        {count > 30 && <div className="lp-notebook-pager"><button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page} of {Math.ceil(count / 30)}</span><button type="button" disabled={page >= Math.ceil(count / 30)} onClick={() => setPage(value => value + 1)}>Next</button></div>}
      </aside>
      <section className={`lp-notebook-editor-panel${fullscreen ? ' lp-notebook-fullscreen' : ''}`} aria-label="Selected notebook item">
        {!selected ? <div className="lp-notebook-editor-empty"><span aria-hidden="true">✎</span><h2>Your learning notes live here</h2><p>Select an item to read or edit it, or create a new note without opening a lesson.</p><button type="button" className="lp-button" onClick={() => void createNote()}>＋ New note</button></div> : <>
          <div className="lp-notebook-editor-toolbar"><div className="lp-notebook-breadcrumb">{selected.course?.title || 'Personal note'}{selected.module && ` / ${selected.module.title}`}{selected.lesson && ` / ${selected.lesson.title}`}{selected.video && ` / ${selected.video.title}`}</div>
            <div className="lp-notebook-tools"><button type="button" aria-label={selected.is_starred ? 'Unstar item' : 'Star item'} aria-pressed={selected.is_starred} onClick={() => void changeItem(selected, { is_starred: !selected.is_starred })}>{selected.is_starred ? '★' : '☆'}</button><select aria-label="Revision status" value={selected.revision_status} onChange={event => void changeItem(selected, { revision_status: event.target.value })}><option value="none">No revision</option><option value="to_revise">To revise</option><option value="revised">Revised</option></select><button type="button" onClick={() => setFullscreen(value => !value)} aria-label={fullscreen ? 'Exit full screen editor' : 'Open full screen editor'}>{fullscreen ? 'Exit full screen' : 'Expand'}</button><button type="button" onClick={() => printable(selected.title, [selected])}>Export</button><button type="button" aria-label="Move item to Trash" onClick={() => void removeItem(selected)}>⋯</button></div></div>
          {selected.kind === 'note' && tab !== 'trash' ? <div className="lp-notebook-editor">
            <input className="lp-notebook-title" aria-label="Note title" value={title} maxLength={180} onChange={event => queueSave(event.target.value, editorRef.current?.innerHTML || content)} />
            <div className="lp-rich-toolbar" role="toolbar" aria-label="Text formatting"><button type="button" onClick={() => format('bold')} aria-label="Bold"><strong>B</strong></button><button type="button" onClick={() => format('italic')} aria-label="Italic"><em>I</em></button><button type="button" onClick={() => format('underline')} aria-label="Underline"><u>U</u></button><button type="button" onClick={() => format('strikeThrough')} aria-label="Strikethrough"><s>S</s></button><button type="button" onClick={() => format('formatBlock', 'h2')} aria-label="Heading">H</button><button type="button" onClick={() => format('insertUnorderedList')} aria-label="Bulleted list">• List</button><button type="button" onClick={() => format('insertOrderedList')} aria-label="Numbered list">1. List</button><button type="button" onClick={() => insertHtml('<ul><li>☐ </li></ul>')} aria-label="Checklist">☐</button><button type="button" onClick={() => format('formatBlock', 'blockquote')} aria-label="Quote">❝</button><button type="button" onClick={() => format('formatBlock', 'pre')} aria-label="Code block">&lt;/&gt;</button><button type="button" onClick={() => insertHtml('<table><tbody><tr><th>Heading</th><th>Heading</th></tr><tr><td>Text</td><td>Text</td></tr></tbody></table>')} aria-label="Insert table">▦</button><button type="button" onClick={addLink} aria-label="Insert link">↗</button><button type="button" onClick={() => format('undo')} aria-label="Undo">↶</button><button type="button" onClick={() => format('redo')} aria-label="Redo">↷</button></div>
            <div ref={editorRef} className="lp-rich-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label="Note content" aria-multiline="true" data-placeholder="Write your learning notes here…" onInput={event => queueSave(title, event.currentTarget.innerHTML)} onBlur={event => { if (saveTimer.current) window.clearTimeout(saveTimer.current); void saveDraft({ title, content: event.currentTarget.innerHTML }, selected) }} />
            <div className="lp-notebook-save-line"><span>{saving ? 'Saving…' : status || 'Autosaves as you type'}</span>{selected.source_url && <Link to={selected.source_url}>Open linked lesson ↗</Link>}</div>
          </div> : <div className="lp-notebook-bookmark-detail"><p className="lp-eyebrow">{selected.kind === 'lesson_bookmark' ? 'WRITTEN LESSON' : selected.kind === 'video_bookmark' ? 'VIDEO MOMENT' : 'TRASH'}</p>{tab !== 'trash' ? <><label>Bookmark title<input className="lp-notebook-title" value={title} maxLength={150} onChange={event => setTitle(event.target.value)} onBlur={() => { if (title.trim() !== selected.title) void changeItem(selected, { title: title.trim() }) }} /></label><label>Description<textarea value={description} maxLength={2000} onChange={event => setDescription(event.target.value)} onBlur={() => { if (description !== (selected.description || '')) void changeItem(selected, { description }) }} /></label></> : <h2>{selected.title}</h2>}{selected.video && <p>Saved at {formatVideoTime(selected.timestamp_seconds || 0)} in {selected.video.title}</p>}{selected.content && <p className="lp-note-content">{plainPreview(selected)}</p>}
            {selected.source_url && <Link className="lp-button" to={selected.source_url}>Open saved lesson ↗</Link>}
            {tab === 'trash' ? <button className="lp-button lp-secondary" type="button" onClick={() => void restoreItem(selected)}>Restore item</button> : <button className="lp-button lp-secondary" type="button" onClick={() => void removeItem(selected)}>Move to Trash</button>}</div>}
        </>}
      </section>
    </div>
  </main>
}

export function SavedVideoBookmarks() { return <MyLearningNotebook initialTab="bookmarks" /> }
