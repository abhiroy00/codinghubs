import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import './doubt-discussion.css'

type Doubt = {
  id: string; concept: string; title: string; question_title: string; question: string
  visibility: 'private' | 'public'; status: 'open' | 'answered'; created_at: string
  answer: string; reply_version: number; answered_by?: string | null
  course?: { slug: string; title: string } | null; learner?: string
  can_follow_up?: boolean
  replies?: { version: number; answer: string; reviewer?: string | null; created_at: string }[]
}
type Message = {
  id: number; kind: string; body: string; author_name?: string | null; author_role: string
  created_at: string; updated_at: string; is_pinned: boolean; helpful_count: number
  helpful_by_me: boolean; can_edit: boolean; can_pin: boolean; can_vote: boolean
}
type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] }
const readError = (error: unknown) => {
  const data = (error as { response?: { data?: { detail?: string } } })?.response?.data
  return data?.detail || 'This action could not be completed. Refresh and try again.'
}

export function StudentDiscussions() { return <DoubtWorkspace educator={false} /> }
export function EducatorDoubtInbox() { return <DoubtWorkspace educator /> }

function DoubtWorkspace({ educator }: { educator: boolean }) {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState<Doubt[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [revisions, setRevisions] = useState<NonNullable<Doubt['replies']>>([])
  const [selected, setSelected] = useState<Doubt | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [course, setCourse] = useState(params.get('course') || '')
  const [lesson, setLesson] = useState(params.get('lesson') || '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [visibility, setVisibility] = useState<'private' | 'public'>('private')
  const [reply, setReply] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [editingMessage, setEditingMessage] = useState<number | null>(null)
  const [editBody, setEditBody] = useState('')
  const [page, setPage] = useState(1)
  const requestedId = params.get('doubt')

  const loadRows = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const path = educator ? '/learning/doubts/review/' : '/learning/discussions/'
      const { data } = await api.get<Page<Doubt>>(path, { params: { q: query, status, course, lesson, page } })
      setRows(data.results)
      const wanted = data.results.find(row => row.id === requestedId) || data.results[0] || null
      setSelected(current => current && data.results.some(row => row.id === current.id)
        ? data.results.find(row => row.id === current.id)! : wanted)
    } catch (cause) { setError(readError(cause)) } finally { setLoading(false) }
  }, [course, educator, lesson, page, query, requestedId, status])

  useEffect(() => { void loadRows() }, [loadRows])
  useEffect(() => {
    if (!selected) { setMessages([]); return }
    const id = selected.id
    api.get<Page<Message>>(`/learning/doubts/${id}/messages/`)
      .then(({ data }) => setMessages(data.results)).catch(cause => setError(readError(cause)))
    api.get<Doubt>(`/learning/doubts/${id}/`)
      .then(({ data }) => { setRevisions(data.replies || []); setSelected(current => current?.id === id ? { ...current, ...data } : current) })
      .catch(cause => setError(readError(cause)))
  }, [selected?.id, selected?.reply_version, selected?.status])

  function pick(row: Doubt) {
    setSelected(row)
    const next = new URLSearchParams(params); next.set('doubt', row.id); setParams(next, { replace: true })
  }
  async function submitQuestion(event: FormEvent) {
    event.preventDefault(); if (!lesson.trim() || !course.trim()) { setError('Open this form from a lesson, or enter its course and lesson slugs above.'); return }
    setBusy(true); setError('')
    try {
      const concept = await api.get<{ version: number }>(`/learning/concepts/${encodeURIComponent(lesson)}/`, { params: { course } })
      await api.post(`/learning/concepts/${encodeURIComponent(lesson)}/doubts/`, {
        request_key: crypto.randomUUID(), version: concept.data.version, title, question: body, visibility,
      })
      setTitle(''); setBody(''); await loadRows()
    } catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }
  async function sendMessage(path: string, payload: Record<string, unknown>, done: () => void) {
    if (!selected) return
    setBusy(true); setError('')
    try { await api.post(path, payload); done(); await loadRows() }
    catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }
  async function vote(message: Message) {
    try {
      const { data } = message.helpful_by_me
        ? await api.delete<Message>(`/learning/doubt-messages/${message.id}/vote/`)
        : await api.post<Message>(`/learning/doubt-messages/${message.id}/vote/`)
      setMessages(current => current.map(row => row.id === message.id ? data : row))
    } catch (cause) { setError(readError(cause)) }
  }
  async function pin(message: Message) {
    try { const { data } = await api.post<Message>(`/learning/doubt-messages/${message.id}/pin/`, { is_pinned: !message.is_pinned }); setMessages(current => current.map(row => row.id === message.id ? data : row)) }
    catch (cause) { setError(readError(cause)) }
  }
  async function saveEdit(message: Message) {
    if (!selected) return
    setBusy(true); setError('')
    try {
      await api.patch(`/learning/doubt-messages/${message.id}/`, { body: editBody, reply_version: selected.reply_version })
      setEditingMessage(null); setEditBody(''); await loadRows()
      const { data } = await api.get<Page<Message>>(`/learning/doubts/${selected.id}/messages/`)
      setMessages(data.results)
    } catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }

  return <main className="lp-page lp-doubts">
    <header className="lp-heading"><div><p className="lp-eyebrow">LEARNING SUPPORT</p><h1>{educator ? 'Educator doubt inbox' : 'Doubts & discussion'}</h1><p className="lp-muted">{educator ? 'Review learner questions for your assigned courses and reply in context.' : 'Ask about a lesson, follow replies and learn from public answers.'}</p></div>
      {!educator && <Link className="lp-button lp-secondary" to="/lms/my-learning">My courses</Link>}</header>
    {error && <p className="lp-doubt-error" role="alert">{error}</p>}
    <div className="lp-doubt-filters" aria-label="Filter discussions">
      <label>Search<input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Question, lesson or reply" /></label>
      <label>Status<select value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}><option value="">All statuses</option><option value="open">Needs a reply</option><option value="answered">Answered</option></select></label>
      <label>Course slug<input value={course} onChange={event => { setCourse(event.target.value); setPage(1) }} placeholder="Course" /></label>
      <label>Lesson slug<input value={lesson} onChange={event => { setLesson(event.target.value); setPage(1) }} placeholder="Lesson" /></label>
    </div>
    <div className="lp-doubt-layout">
      <section className="lp-doubt-list" aria-label={educator ? 'Learner doubts' : 'Discussion questions'}>
        {!educator && <form className="lp-panel lp-doubt-form" onSubmit={submitQuestion}>
          <h2>Ask a lesson question</h2>
          <label>Question title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label>Details<textarea required minLength={10} maxLength={2000} rows={4} value={body} onChange={event => setBody(event.target.value)} placeholder="Describe what you tried and where you got stuck." /></label>
          <label>Who can see this?<select value={visibility} onChange={event => setVisibility(event.target.value as 'private' | 'public')}><option value="private">Only me and my educators</option><option value="public">Public lesson discussion</option></select></label>
          <button className="lp-button" disabled={busy}>Submit question</button>
        </form>}
        <h2>{educator ? 'Inbox' : 'Your questions and public discussions'}</h2>
        {loading ? <p role="status">Loading questions…</p> : rows.length ? rows.map(row => <button className={`lp-doubt-row${selected?.id === row.id ? ' is-selected' : ''}`} key={row.id} onClick={() => pick(row)}>
          <span className="lp-doubt-row-top"><strong>{row.question_title || row.title}</strong><span className={`lp-doubt-status lp-doubt-${row.status}`}>{row.status}</span></span>
          <span>{row.course?.title || row.concept} · {row.title}</span>{row.learner && <span>Student: {row.learner}</span>}
          <span className="lp-doubt-row-bottom">{row.visibility} · {new Date(row.created_at).toLocaleDateString()}</span>
        </button>) : <p className="lp-muted">No discussions match these filters.</p>}
        <div className="lp-actions"><button className="lp-button lp-secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page}</span><button className="lp-button lp-secondary" disabled={rows.length < 25} onClick={() => setPage(value => value + 1)}>Next</button></div>
      </section>
      <section className="lp-panel lp-doubt-thread" aria-label="Selected doubt conversation">
        {selected ? <><p className="lp-eyebrow">{selected.course?.title || selected.concept} / {selected.title}</p><h2>{selected.question_title || selected.title}</h2><p className="lp-muted">{selected.visibility === 'private' ? 'Private · visible only to the learner and assigned educators' : 'Public lesson discussion'}</p>
          <div className="lp-message-thread">{messages.map(message => <article className={`lp-thread-message lp-message-${message.author_role}${message.is_pinned ? ' is-pinned' : ''}`} key={message.id}>
            <div className="lp-thread-meta"><strong>{message.author_name || (message.author_role === 'educator' ? 'Educator' : 'Learner')}</strong><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>{message.is_pinned && <span className="lp-doubt-status">Pinned answer</span>}</div>
            {editingMessage === message.id ? <div className="lp-doubt-edit"><label>Edit educator answer<textarea minLength={10} maxLength={4000} rows={4} value={editBody} onChange={event => setEditBody(event.target.value)} /></label><button className="lp-button" disabled={busy} onClick={() => void saveEdit(message)}>Save revision</button><button className="lp-text-button" onClick={() => setEditingMessage(null)}>Cancel</button></div> : <p>{message.body}</p>}
            {message.can_edit && editingMessage !== message.id && <button className="lp-text-button" onClick={() => { setEditingMessage(message.id); setEditBody(message.body) }}>Edit answer</button>}
            {message.can_vote && <button className="lp-text-button" onClick={() => void vote(message)}>{message.helpful_by_me ? 'Helpful ✓' : 'Helpful'} · {message.helpful_count}</button>}
            {message.can_pin && <button className="lp-text-button" onClick={() => void pin(message)}>{message.is_pinned ? 'Unpin answer' : 'Pin official answer'}</button>}
          </article>)}</div>
          {educator && <form className="lp-doubt-reply" onSubmit={event => { event.preventDefault(); void sendMessage(`/learning/doubts/${selected.id}/`, { reply_version: selected.reply_version, answer: reply }, () => setReply('')) }}>
            <label>Educator reply<textarea required minLength={10} maxLength={4000} rows={4} value={reply} onChange={event => setReply(event.target.value)} /></label><button className="lp-button" disabled={busy}>Send reply</button>
          </form>}
          {!educator && selected.can_follow_up && <form className="lp-doubt-reply" onSubmit={event => { event.preventDefault(); void sendMessage(`/learning/doubts/${selected.id}/messages/`, { body: followUp }, () => setFollowUp('')) }}>
            <label>Ask a follow-up<textarea required minLength={3} maxLength={4000} rows={3} value={followUp} onChange={event => setFollowUp(event.target.value)} /></label><button className="lp-button" disabled={busy}>Send follow-up</button>
          </form>}
          {revisions.length > 0 && <details className="lp-doubt-history"><summary>Answer revision history</summary><ol>{revisions.map(revision => <li key={revision.version}><strong>Revision {revision.version}</strong> · {revision.reviewer || 'Educator'} · {new Date(revision.created_at).toLocaleString()}<p>{revision.answer}</p></li>)}</ol></details>}
        </> : <div className="lp-doubt-empty"><h2>Choose a discussion</h2><p className="lp-muted">Select a question to read its full conversation.</p></div>}
      </section>
    </div>
  </main>
}
