import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import { courseNotesLink } from './course-links'
import { formatVideoTime, type VideoBookmark, type VideoNote, type VideoResource } from './video-learning'
import './video-workspace.css'

type Tab = 'notes' | 'bookmarks' | 'resources'
interface ModuleInfo { id: number; slug:string; number: number; title: string }
interface VideoInfo { id: number; title: string; duration_seconds: number; module: ModuleInfo | null }
interface WorkspaceProps { courseSlug: string; video: VideoInfo; currentTime: number; onSeek: (seconds: number) => void }
interface NoteDraft { id: number | null; timestamp_seconds: number; content: string; document_version?: number }
interface BookmarkDraft { id: number | null; timestamp_seconds: number; title: string; description: string }

function messageFor(error: unknown, fallback: string) {
  const detail = (error as { response?: { data?: { detail?: string } } }).response?.data?.detail
  return detail || fallback
}

export function VideoWorkspacePanel({ courseSlug, video, currentTime, onSeek }: WorkspaceProps) {
  const [tab, setTab] = useState<Tab>('notes')
  const [notes, setNotes] = useState<VideoNote[]>([])
  const [bookmarks, setBookmarks] = useState<VideoBookmark[]>([])
  const [resources, setResources] = useState<VideoResource[]>([])
  const [draft, setDraft] = useState<NoteDraft | null>(null)
  const [noteStatus, setNoteStatus] = useState('')
  const [noteError, setNoteError] = useState('')
  const [noteQuery, setNoteQuery] = useState('')
  const [bookmarkDraft, setBookmarkDraft] = useState<BookmarkDraft | null>(null)
  const [bookmarkError, setBookmarkError] = useState('')
  const [bookmarkStatus, setBookmarkStatus] = useState('')
  const [loadingNotes, setLoadingNotes] = useState(true)
  const [loadingResources, setLoadingResources] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  const isAiEngineering = courseSlug === 'ai-engineering'
  const visibleResources = isAiEngineering
    ? resources.filter(resource => {
      const title = resource.title.toLowerCase()
      const url = (resource.url || '').toLowerCase()
      return !(title.includes('crash course') && (title.includes('machine learning') || title.includes('google ml')))
        && !url.includes('developers.google.com/machine-learning/crash-course')
    })
    : resources
  const textarea = useRef<HTMLTextAreaElement>(null)
  const latestDraft = useRef<NoteDraft | null>(null)
  const saving = useRef(false)
  latestDraft.current = draft

  const reloadNotes = useCallback(async () => {
    setLoadingNotes(true)
    setLoadError('')
    try {
      const results = await Promise.all([
        api.get<VideoNote[]>('/learning/videos/' + video.id + '/notes/'),
        api.get<VideoBookmark[]>('/learning/videos/' + video.id + '/bookmarks/'),
      ])
      setNotes(results[0].data)
      setBookmarks(results[1].data)
    } catch (error) {
      setLoadError(messageFor(error, 'Your notes and bookmarks could not be loaded. Retry when you are back online.'))
    } finally { setLoadingNotes(false) }
  }, [video.id])
  useEffect(() => { void reloadNotes() }, [reloadNotes, retryTick])

  useEffect(() => {
    let active = true
    setLoadingResources(true)
    api.get<VideoResource[]>('/learning/courses/' + encodeURIComponent(courseSlug) + '/video-resources/')
      .then(({ data }) => { if (active) setResources(data) })
      .catch(() => { if (active) setLoadError('Course resources could not be loaded.') })
      .finally(() => { if (active) setLoadingResources(false) })
    return () => { active = false }
  }, [courseSlug])

  const persistDraft = useCallback(async (value: NoteDraft) => {
    if (!value.content.trim()) return
    if (saving.current) { latestDraft.current = value; return }
    saving.current = true
    setNoteStatus('Saving…')
    setNoteError('')
    let saved: VideoNote | null = null
    try {
      const url = value.id ? '/learning/video-notes/' + value.id + '/' : '/learning/videos/' + video.id + '/notes/'
      const body = { timestamp_seconds: value.timestamp_seconds, content: value.content, ...(value.document_version ? { document_version: value.document_version } : {}) }
      const response = value.id ? await api.patch<VideoNote>(url, body) : await api.post<VideoNote>(url, body)
      const data = response.data
      saved = data
      setNotes(rows => [data, ...rows.filter(row => row.id !== data.id)].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds))
      const current = latestDraft.current
      if (current && current.timestamp_seconds === value.timestamp_seconds && (current.id === value.id || current.id === null)) {
        setDraft({ ...current, id: data.id, document_version: data.document_version })
        if (current.content === value.content) setNoteStatus('Saved across your devices.')
      }
    } catch (error) {
      setNoteError(messageFor(error, 'Note could not be saved. Your text is still here; retry when your connection returns.'))
      setNoteStatus('Not saved')
    } finally {
      saving.current = false
      const current = latestDraft.current
      if (saved && current && current.timestamp_seconds === value.timestamp_seconds && current.content !== value.content) {
        const next = { ...current, id: saved.id, document_version: saved.document_version }
        window.setTimeout(() => void persistDraft(next), 0)
      }
    }
  }, [video.id])

  useEffect(() => {
    if (!draft || !draft.content.trim()) return
    setNoteStatus('Unsaved changes')
    const timer = window.setTimeout(() => { void persistDraft(draft) }, 700)
    return () => window.clearTimeout(timer)
  }, [draft, persistDraft])

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (event.key.toLowerCase() === 'b' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        setTab('bookmarks')
        setBookmarkDraft({ id: null, timestamp_seconds: Math.floor(currentTime), title: 'Bookmark at ' + formatVideoTime(currentTime), description: '' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentTime])

  const visibleNotes = useMemo(() => {
    const query = noteQuery.trim().toLowerCase()
    return notes.filter(note => !query || note.content.toLowerCase().includes(query))
  }, [notes, noteQuery])

  function startNote() {
    if (draft && draft.content.trim()) void persistDraft(draft)
    setDraft({ id: null, timestamp_seconds: Math.floor(currentTime), content: '' })
    setNoteStatus('')
    setNoteError('')
    window.setTimeout(() => textarea.current?.focus(), 0)
  }

  async function deleteNote(id: number) {
    try {
      await api.delete('/learning/video-notes/' + id + '/')
      setNotes(rows => rows.filter(row => row.id !== id))
      if (draft && draft.id === id) setDraft(null)
      setNoteStatus('Note deleted.')
    } catch (error) { setNoteError(messageFor(error, 'Note could not be deleted. Try again.')) }
  }

  async function saveBookmark(event: FormEvent) {
    event.preventDefault()
    if (!bookmarkDraft) return
    setBookmarkError('')
    setBookmarkStatus('Saving…')
    try {
      const path = bookmarkDraft.id ? '/learning/video-bookmarks/' + bookmarkDraft.id + '/' : '/learning/videos/' + video.id + '/bookmarks/'
      const body = { timestamp_seconds: bookmarkDraft.timestamp_seconds, title: bookmarkDraft.title, description: bookmarkDraft.description }
      const response = bookmarkDraft.id ? await api.patch<VideoBookmark>(path, body) : await api.post<VideoBookmark>(path, body)
      const data = response.data
      setBookmarks(rows => [...rows.filter(row => row.id !== data.id), data].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds))
      setBookmarkDraft(null)
      setBookmarkStatus('Bookmark saved.')
    } catch (error) {
      setBookmarkError(messageFor(error, 'Bookmark could not be saved. Check the timestamp or connection and retry.'))
      setBookmarkStatus('')
    }
  }

  async function deleteBookmark(id: number) {
    try {
      await api.delete('/learning/video-bookmarks/' + id + '/')
      setBookmarks(rows => rows.filter(row => row.id !== id))
      if (bookmarkDraft && bookmarkDraft.id === id) setBookmarkDraft(null)
      setBookmarkStatus('Bookmark deleted.')
    } catch (error) { setBookmarkError(messageFor(error, 'Bookmark could not be deleted. Try again.')) }
  }

  function handleNoteKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.ctrlKey && event.key === 'Enter' && draft) {
      event.preventDefault()
      void persistDraft(draft)
    }
  }

  return <aside className="lp-workspace-panel" aria-label="Learning tools">
    <div className="lp-workspace-tabs" role="tablist" aria-label="Learning tools">
      {(['notes', 'bookmarks', 'resources'] as const).map(name => <button key={name} type="button" role="tab" aria-selected={tab === name}
        id={'video-tab-' + name} aria-controls={'video-panel-' + name} onClick={() => setTab(name)}>{name[0].toUpperCase() + name.slice(1)}
        {name === 'notes' && notes.length > 0 && <span className="lp-tab-count">{notes.length}</span>}
        {name === 'bookmarks' && bookmarks.length > 0 && <span className="lp-tab-count">{bookmarks.length}</span>}</button>)}
    </div>
    {loadError && <p className="lp-tool-error" role="alert">{loadError} <button type="button" onClick={() => setRetryTick(value => value + 1)}>Retry</button></p>}
    {tab === 'notes' && <section className="lp-tool-panel" id="video-panel-notes" role="tabpanel" aria-labelledby="video-tab-notes">
      <div className="lp-tool-heading"><div><h2>My notes</h2><p>Timestamped notes save to your account.</p></div>
        <button type="button" className="lp-button" onClick={startNote}>Add note at {formatVideoTime(currentTime)}</button></div>
      <label className="lp-tool-search">Search notes<input type="search" value={noteQuery} onChange={event => setNoteQuery(event.target.value)} placeholder="Find a note" /></label>
      {draft && <form className="lp-note-composer" onSubmit={event => { event.preventDefault(); void persistDraft(draft) }}>
        <label>Note at {formatVideoTime(draft.timestamp_seconds)}<textarea ref={textarea} maxLength={20000} rows={4} value={draft.content}
          onChange={event => { setDraft({ ...draft, content: event.target.value }); setNoteError('') }} onKeyDown={handleNoteKey}
          placeholder="Write a note about this moment…" /></label>
        <div className="lp-tool-actions"><span role={noteError ? 'alert' : 'status'}>{noteError || noteStatus || 'Autosaves as you type'}</span>
          {noteError && <button type="button" onClick={() => void persistDraft(draft)}>Retry save</button>}
          <button type="submit" disabled={!draft.content.trim()}>Save now · Ctrl + Enter</button>
          <button type="button" onClick={() => setDraft(null)}>Close</button></div>
      </form>}
      {loadingNotes ? <p role="status">Loading notes…</p> : visibleNotes.length ? <ol className="lp-saved-list lp-notes-list">{visibleNotes.map(note => <li key={note.id}>
        <button type="button" className="lp-saved-jump" onClick={() => onSeek(note.timestamp_seconds)}><time>{formatVideoTime(note.timestamp_seconds)}</time><span>{note.content}</span></button>
        <div className="lp-small-actions"><button type="button" onClick={() => { if (draft && draft.content.trim()) void persistDraft(draft); setDraft({ id: note.id, timestamp_seconds: note.timestamp_seconds, content: note.content }) }}>Edit</button>
          <button type="button" onClick={() => void deleteNote(note.id)}>Delete</button></div>
      </li>)}</ol> : <p className="lp-empty-line">{noteQuery ? 'No notes match your search.' : 'Your notes for this video will appear here.'}</p>}
      <Link className="lp-notebook-link" to="/lms/notebook">View all notes in My Learning Notebook</Link>
    </section>}
    {tab === 'bookmarks' && <section className="lp-tool-panel" id="video-panel-bookmarks" role="tabpanel" aria-labelledby="video-tab-bookmarks">
      <div className="lp-tool-heading"><div><h2>Saved bookmarks</h2><p>Jump back to any saved moment.</p></div>
        <button type="button" className="lp-button" onClick={() => setBookmarkDraft({ id: null, timestamp_seconds: Math.floor(currentTime), title: 'Bookmark at ' + formatVideoTime(currentTime), description: '' })}>Bookmark {formatVideoTime(currentTime)}</button></div>
      {bookmarkDraft && <form className="lp-note-composer" onSubmit={event => void saveBookmark(event)}>
        <label>Timestamp (seconds)<input type="number" min="0" max={video.duration_seconds} value={bookmarkDraft.timestamp_seconds} onChange={event => setBookmarkDraft({ ...bookmarkDraft, timestamp_seconds: Number(event.target.value) })} /></label>
        <label>Title<input required maxLength={150} value={bookmarkDraft.title} onChange={event => setBookmarkDraft({ ...bookmarkDraft, title: event.target.value })} /></label>
        <label>Description (optional)<textarea rows={2} maxLength={2000} value={bookmarkDraft.description} onChange={event => setBookmarkDraft({ ...bookmarkDraft, description: event.target.value })} /></label>
        {bookmarkError && <p role="alert">{bookmarkError}</p>}
        <div className="lp-tool-actions"><button type="submit">Save bookmark</button><button type="button" onClick={() => setBookmarkDraft(null)}>Cancel</button></div>
      </form>}
      {bookmarkStatus && <p role="status">{bookmarkStatus}</p>}
      {loadingNotes ? <p role="status">Loading bookmarks…</p> : bookmarks.length ? <ol className="lp-saved-list">{bookmarks.map(bookmark => <li key={bookmark.id}>
        <button type="button" className="lp-saved-jump" onClick={() => onSeek(bookmark.timestamp_seconds)}><time>{formatVideoTime(bookmark.timestamp_seconds)}</time><span><strong>{bookmark.title}</strong>{bookmark.description && <small>{bookmark.description}</small>}</span></button>
        <div className="lp-small-actions"><button type="button" onClick={() => setBookmarkDraft({ id: bookmark.id, timestamp_seconds: bookmark.timestamp_seconds, title: bookmark.title, description: bookmark.description })}>Edit</button>
          <button type="button" onClick={() => void deleteBookmark(bookmark.id)}>Delete</button></div>
      </li>)}</ol> : <p className="lp-empty-line">No bookmarks for this video yet.</p>}
      <Link className="lp-notebook-link" to="/lms/bookmarks">View all saved bookmarks</Link>
    </section>}
    {tab === 'resources' && <section className="lp-tool-panel" id="video-panel-resources" role="tabpanel" aria-labelledby="video-tab-resources">
      <div className="lp-tool-heading"><div><h2>Course resources</h2><p>Published references, code and practice materials.</p></div></div>
      {loadingResources ? <p role="status">Loading course resources…</p> : visibleResources.length || isAiEngineering ? <ul className="lp-resources-list">
        {isAiEngineering && <li><span className="lp-resource-kind">Course notes</span><strong>Machine Learning</strong><small>Read the Machine Learning notes in the Coding Hub library.</small><Link to={courseNotesLink('machine-learning')}>Open resource</Link></li>}
        {visibleResources.map((resource, index) => <li key={resource.kind + ':' + (resource.lesson?.slug || '') + ':' + resource.title + ':' + index}>
        <span className="lp-resource-kind">{resource.kind}</span><strong>{resource.title}</strong>
        {resource.lesson && <small>{resource.module ? 'Module ' + resource.module.number + ': ' + resource.module.title + ' · ' : ''}{resource.lesson.title}</small>}
        <Link to={courseNotesLink(courseSlug)}>Open resource</Link>
        {resource.body && <details><summary>View material</summary><pre>{resource.body}</pre></details>}
        {resource.lesson && <Link to={'/lms/learn/' + courseSlug + '/' + resource.lesson.slug}>Open lesson</Link>}
      </li>)}</ul> : <p className="lp-empty-line">No published course resources are attached yet.</p>}
    </section>}
  </aside>
}
