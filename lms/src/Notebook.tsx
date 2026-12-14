import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { fetchAllVideoBookmarks, fetchAllVideoNotes, formatVideoTime, printNotesPdf, videoWorkspaceLink, type NoteFilters, type VideoBookmark, type VideoNote } from './video-learning'

type NotebookKind = 'notes' | 'bookmarks'
interface LessonProgress { slug: string; title: string; bookmark: boolean; course?: { slug: string; title: string } | null }

function errorMessage(error: unknown) {
  return (error as { response?: { data?: { detail?: string } } }).response?.data?.detail || 'This request failed. Check your connection and retry.'
}

function useNotebookRows(kind: NotebookKind, retry: number) {
  const [notes, setNotes] = useState<VideoNote[]>([])
  const [bookmarks, setBookmarks] = useState<VideoBookmark[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const request = kind === 'notes' ? fetchAllVideoNotes() : fetchAllVideoBookmarks()
    request.then(rows => {
      if (!active) return
      if (kind === 'notes') setNotes(rows as VideoNote[])
      else setBookmarks(rows as VideoBookmark[])
    }).catch(error => { if (active) setError(errorMessage(error)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [kind, retry])
  return { notes, setNotes, bookmarks, setBookmarks, loading, error }
}

function printError(error: unknown) {
  return (error as Error).message || 'PDF view could not be opened. Allow pop-ups and retry.'
}

export function MyLearningNotebook() {
  const [retry, setRetry] = useState(0)
  const { notes, setNotes, loading, error } = useNotebookRows('notes', retry)
  const [search, setSearch] = useState('')
  const [course, setCourse] = useState('')
  const [module, setModule] = useState('')
  const [lesson, setLesson] = useState('')
  const [ordering, setOrdering] = useState<'latest' | 'oldest'>('latest')
  const [edit, setEdit] = useState<VideoNote | null>(null)
  const [editText, setEditText] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const courses = useMemo(() => [...new Map(notes.map(note => [note.course.slug, note.course.title])).entries()], [notes])
  const modules = useMemo(() => [...new Map(notes.filter(note => !course || note.course.slug === course).flatMap(note => note.module ? [[String(note.module.id), 'Module ' + note.module.number + ': ' + note.module.title] as const] : [])).entries()], [notes, course])
  const lessons = useMemo(() => [...new Map(notes.filter(note => (!course || note.course.slug === course) && (!module || note.module?.id === Number(module))).map(note => [String(note.video.id), note.video.title])).entries()], [notes, course, module])
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return notes.filter(note => (!course || note.course.slug === course) && (!module || note.module?.id === Number(module))
      && (!lesson || note.video.id === Number(lesson)) && (!query || [note.content, note.video.title, note.course.title, note.module?.title ?? ''].join(' ').toLowerCase().includes(query)))
      .sort((a, b) => ordering === 'latest' ? b.updated_at.localeCompare(a.updated_at) : a.updated_at.localeCompare(b.updated_at))
  }, [notes, search, course, module, lesson, ordering])

  async function saveEdit(event: FormEvent) {
    event.preventDefault()
    if (!edit) return
    setActionError('')
    try {
      const { data } = await api.patch<VideoNote>('/learning/video-notes/' + edit.id + '/', { content: editText })
      setNotes(all => all.map(note => note.id === data.id ? data : note))
      setEdit(null)
      setNotice('Note saved.')
    } catch (failure) { setActionError(errorMessage(failure)) }
  }

  async function remove(id: number) {
    setActionError('')
    try {
      await api.delete('/learning/video-notes/' + id + '/')
      setNotes(all => all.filter(note => note.id !== id))
      setNotice('Note deleted.')
    } catch (failure) { setActionError(errorMessage(failure)) }
  }

  async function exportNotes(filters: NoteFilters, title: string) {
    setActionError('')
    const pdfWindow = window.open('', '_blank')
    if (!pdfWindow) { setActionError('Allow pop-ups to create the printable notes document.'); return }
    try { printNotesPdf(title, await fetchAllVideoNotes({ ...filters, ordering: 'oldest' }), pdfWindow) }
    catch (failure) { pdfWindow.close(); setActionError(printError(failure)) }
  }

  return <main className="lp-page lp-notebook">
    <div className="lp-heading"><div><p className="lp-eyebrow">YOUR LEARNING</p><h1>My Learning Notebook</h1><p className="lp-muted">Private notes saved to your account and available across your devices.</p></div>
      <Link className="lp-button lp-secondary" to="/lms/bookmarks">View saved bookmarks</Link></div>
    {error && <p className="lp-tool-error" role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
    {actionError && <p className="lp-tool-error" role="alert">{actionError}</p>}
    {notice && <p role="status" className="lp-tool-status">{notice}</p>}
    <section className="lp-notebook-toolbar" aria-label="Filter your notes">
      <label>Search notes<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search notes, courses and lessons" /></label>
      <label>Course<select value={course} onChange={event => { setCourse(event.target.value); setModule(''); setLesson('') }}><option value="">All courses</option>{courses.map(([slug, title]) => <option key={slug} value={slug}>{title}</option>)}</select></label>
      <label>Module<select value={module} onChange={event => { setModule(event.target.value); setLesson('') }}><option value="">All modules</option>{modules.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
      <label>Lesson<select value={lesson} onChange={event => setLesson(event.target.value)}><option value="">All lessons</option>{lessons.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
      <label>Sort<select value={ordering} onChange={event => setOrdering(event.target.value as 'latest' | 'oldest')}><option value="latest">Latest first</option><option value="oldest">Oldest first</option></select></label>
    </section>
    <div className="lp-notebook-exports">
      <span>{rows.length} {rows.length === 1 ? 'note' : 'notes'}</span>
      <button type="button" className="lp-button lp-secondary" disabled={!notes.length} onClick={() => void exportNotes({}, 'All learning notes')}>Export all notes as PDF</button>
      <button type="button" className="lp-button lp-secondary" disabled={!course || !notes.length} onClick={() => void exportNotes({ course }, 'Course notes')}>Export course notes as PDF</button>
      <button type="button" className="lp-button lp-secondary" disabled={!lesson || !notes.length} onClick={() => void exportNotes({ lesson: Number(lesson) }, 'Lesson notes')}>Export lesson notes as PDF</button>
    </div>
    {loading ? <p role="status">Loading your notebook…</p> : rows.length ? <ol className="lp-notebook-list">{rows.map(note => <li className="lp-notebook-card" key={note.id}>
      {edit?.id === note.id ? <form onSubmit={saveEdit}>
        <label>Edit note<textarea rows={5} maxLength={20000} value={editText} onChange={event => setEditText(event.target.value)} /></label>
        <div className="lp-small-actions"><button type="submit" disabled={!editText.trim()}>Save note</button><button type="button" onClick={() => setEdit(null)}>Cancel</button></div>
      </form> : <>
        <div className="lp-note-meta"><Link to={videoWorkspaceLink(note)}>{note.course.title}</Link>
          {note.module && <span>Module {note.module.number}: {note.module.title}</span>}<span>{note.video.title}</span>
          <time>{formatVideoTime(note.timestamp_seconds)}</time></div>
        <p className="lp-note-content">{note.content}</p>
        <div className="lp-small-actions"><Link to={videoWorkspaceLink(note)}>Open lesson at note</Link>
          <button type="button" onClick={() => { setEdit(note); setEditText(note.content) }}>Edit</button>
          <button type="button" onClick={() => void remove(note.id)}>Delete</button></div>
      </>}
    </li>)}</ol> : <section className="lp-empty"><h2>{notes.length ? 'No notes match these filters' : 'Your notebook is empty'}</h2><p>Write a timestamped note while watching a video and it will appear here.</p><Link className="lp-button" to="/lms/my-learning">Go to My courses</Link></section>}
  </main>
}

export function SavedVideoBookmarks() {
  const [retry, setRetry] = useState(0)
  const { bookmarks, setBookmarks, loading, error } = useNotebookRows('bookmarks', retry)
  const [search, setSearch] = useState('')
  const [course, setCourse] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const courses = useMemo(() => [...new Map(bookmarks.map(row => [row.course.slug, row.course.title])).entries()], [bookmarks])
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return bookmarks.filter(row => (!course || row.course.slug === course)
      && (!query || [row.title, row.description, row.video.title, row.course.title, row.module?.title ?? ''].join(' ').toLowerCase().includes(query)))
      .sort((a, b) => a.course.title.localeCompare(b.course.title) || a.video.position - b.video.position || a.timestamp_seconds - b.timestamp_seconds)
  }, [bookmarks, course, search])

  async function remove(id: number) {
    setActionError('')
    try {
      await api.delete('/learning/video-bookmarks/' + id + '/')
      setBookmarks(all => all.filter(row => row.id !== id))
      setNotice('Bookmark deleted.')
    } catch (failure) { setActionError(errorMessage(failure)) }
  }

  return <main className="lp-page lp-notebook">
    <div className="lp-heading"><div><p className="lp-eyebrow">YOUR LEARNING</p><h1>Saved Bookmarks</h1><p className="lp-muted">Your saved video moments, grouped in course and episode order.</p></div>
      <Link className="lp-button lp-secondary" to="/lms/notebook">View My Learning Notebook</Link></div>
    {error && <p className="lp-tool-error" role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
    {actionError && <p className="lp-tool-error" role="alert">{actionError}</p>}
    {notice && <p role="status" className="lp-tool-status">{notice}</p>}
    <section className="lp-notebook-toolbar" aria-label="Filter saved bookmarks">
      <label>Search bookmarks<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title, course or lesson" /></label>
      <label>Course<select value={course} onChange={event => setCourse(event.target.value)}><option value="">All courses</option>{courses.map(([slug, title]) => <option key={slug} value={slug}>{title}</option>)}</select></label>
      <span>{rows.length} {rows.length === 1 ? 'bookmark' : 'bookmarks'}</span>
    </section>
    {loading ? <p role="status">Loading bookmarks…</p> : rows.length ? <ol className="lp-notebook-list">{rows.map(bookmark => <li className="lp-notebook-card" key={bookmark.id}>
      <div className="lp-note-meta"><Link to={videoWorkspaceLink(bookmark)}>{bookmark.course.title}</Link>
        {bookmark.module && <span>Module {bookmark.module.number}: {bookmark.module.title}</span>}<span>{bookmark.video.title}</span>
        <time>{formatVideoTime(bookmark.timestamp_seconds)}</time></div>
      <h2>{bookmark.title}</h2>{bookmark.description && <p className="lp-note-content">{bookmark.description}</p>}
      <div className="lp-small-actions"><Link to={videoWorkspaceLink(bookmark)}>Open lesson at bookmark</Link><button type="button" onClick={() => void remove(bookmark.id)}>Delete</button></div>
    </li>)}</ol> : <section className="lp-empty"><h2>{bookmarks.length ? 'No bookmarks match these filters' : 'No saved video bookmarks yet'}</h2><p>Bookmark a moment from a video to find it quickly later.</p><Link className="lp-button" to="/lms/my-learning">Go to My courses</Link></section>}
    <SavedLessonBookmarks />
  </main>
}

function SavedLessonBookmarks() {
  const [rows, setRows] = useState<LessonProgress[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api.get<LessonProgress[]>('/learning/progress/').then(({ data }) => {
      if (active) setRows(data.filter(row => row.bookmark))
    }).catch(failure => { if (active) setError(errorMessage(failure)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  return <section aria-labelledby="lp-saved-lessons-title">
    <h2 id="lp-saved-lessons-title">Bookmarked lessons</h2>
    <p className="lp-muted">Lessons you saved from the written course syllabus.</p>
    {error && <p className="lp-tool-error" role="alert">{error}</p>}
    {loading ? <p role="status">Loading bookmarked lessons…</p> : rows.length ? <ol className="lp-notebook-list">{rows.map(row => {
      const course = row.course?.slug || 'ai-engineering'
      return <li className="lp-notebook-card" key={row.slug}>
        <div className="lp-note-meta"><span>{row.course?.title || 'Learning path'}</span><span>{row.title}</span></div>
        <div className="lp-small-actions"><Link to={`/lms/learn/${course}/${row.slug}/`}>Open bookmarked lesson</Link></div>
      </li>
    })}</ol> : <p className="lp-empty-line">No bookmarked lessons yet.</p>}
  </section>
}
