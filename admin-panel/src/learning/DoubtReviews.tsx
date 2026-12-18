import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { learningApi, type Paged } from '../api'
import './learning-admin.css'

type Doubt = {
  id: string; concept: string; title: string; question_title: string; question: string
  visibility: 'private' | 'public'; status: string; created_at: string
  reply_version: number; course?: { slug: string; title: string } | null; learner: string
  can_delete?: boolean
  replies?: { version: number; answer: string; reviewer: string | null; created_at: string }[]
}
type Message = {
  id: number; kind: string; body: string; author_name: string | null; author_role: string
  created_at: string; is_pinned: boolean; helpful_count: number; can_edit: boolean; can_pin: boolean
}
type Report = {id:number;doubt_id:string;title:string;reporter:string;reason:string;details:string;status:string;created_at:string}

function errorText(error: unknown) {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (data && typeof data === 'object') {
    const detail = (data as { detail?: unknown }).detail
    if (typeof detail === 'string') return detail
    return Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(' ') : String(value)}`).join(' ')
  }
  return 'Could not complete that request. Refresh and try again.'
}

export function DoubtReviewQueue() {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState<Doubt[]>([])
  const [summary,setSummary]=useState<{total:number;pending:number;unanswered:number;resolved:number;active:number;reported:number;educator_replies:number}>()
  const [reports,setReports]=useState<Report[]>([])
  const [selected, setSelected] = useState<Doubt | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [course, setCourse] = useState('')
  const [lesson, setLesson] = useState('')
  const [page, setPage] = useState(1)
  const [reply, setReply] = useState('')
  const [editingMessage, setEditingMessage] = useState<number | null>(null)
  const [editBody, setEditBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestedId = params.get('doubt')

  const loadQueue = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const { data } = await learningApi.get<Paged<Doubt> & {summary?:typeof summary}>('/learning/doubts/review/', { q: query, status, course, lesson, page })
      setRows(data.results)
      if(data.summary)setSummary(data.summary)
      const requested = data.results.find(row => row.id === requestedId)
      setSelected(current => current ? data.results.find(row => row.id === current.id) || requested || null : requested || data.results[0] || null)
    } catch (cause) { setError(errorText(cause)) } finally { setLoading(false) }
  }, [course, lesson, page, query, requestedId, status])

  useEffect(() => { void loadQueue() }, [loadQueue])
  useEffect(()=>{learningApi.get<Paged<Report>>('/learning/doubts/reports/').then(({data})=>setReports(data.results)).catch(()=>undefined)},[rows.length])
  useEffect(() => {
    if (!selected) { setMessages([]); return }
    let active = true
    Promise.all([
      learningApi.get<Paged<Message>>(`/learning/doubts/${selected.id}/messages/`),
      learningApi.get<Doubt>(`/learning/doubts/${selected.id}/`),
    ]).then(([thread, detail]) => {
      if (!active) return
      setMessages(thread.data.results)
      setSelected(current => current?.id === selected.id ? { ...current, ...detail.data } : current)
    }).catch(cause => { if (active) setError(errorText(cause)) })
    return () => { active = false }
  }, [selected?.id, selected?.reply_version, selected?.status])

  function choose(doubt: Doubt) {
    setSelected(doubt)
    const next = new URLSearchParams(params); next.set('doubt', doubt.id); setParams(next, { replace: true })
  }

  async function submitReply(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    setBusy(true); setError('')
    try {
      await learningApi.post(`/learning/doubts/${selected.id}/`, { reply_version: selected.reply_version, answer: reply })
      setReply(''); await loadQueue()
    } catch (cause) { setError(errorText(cause)) } finally { setBusy(false) }
  }

  async function pin(message: Message) {
    try {
      await learningApi.post(`/learning/doubt-messages/${message.id}/pin/`, { is_pinned: !message.is_pinned })
      const { data } = await learningApi.get<Paged<Message>>(`/learning/doubts/${selected?.id}/messages/`)
      setMessages(data.results)
    } catch (cause) { setError(errorText(cause)) }
  }

  async function saveEdit(message: Message) {
    if (!selected) return
    setBusy(true); setError('')
    try {
      await learningApi.patch(`/learning/doubt-messages/${message.id}/`, { body: editBody, reply_version: selected.reply_version })
      setEditingMessage(null); setEditBody(''); await loadQueue()
    } catch (cause) { setError(errorText(cause)) } finally { setBusy(false) }
  }

  async function reviewReport(report:Report,status:'resolved'|'dismissed'){
    try{await learningApi.patch(`/learning/doubts/reports/${report.id}/`,{status});setReports(current=>current.filter(item=>item.id!==report.id));await loadQueue()}
    catch(cause){setError(errorText(cause))}
  }
  async function toggleClosed(){if(!selected)return;try{await learningApi.patch(`/learning/doubts/${selected.id}/`,{is_closed:selected.status!=='closed'});await loadQueue()}catch(cause){setError(errorText(cause))}}
  async function deleteQuestion(){
    if(!selected||!selected.can_delete)return
    if(!window.confirm(`Remove “${selected.question_title || selected.title}” from the discussion feed?`))return
    setBusy(true);setError('')
    try{
      await learningApi.delete(`/learning/doubts/${selected.id}/`)
      setSelected(null);setMessages([])
      const next=new URLSearchParams(params);next.delete('doubt');setParams(next,{replace:true})
      await loadQueue()
    }catch(cause){setError(errorText(cause))}finally{setBusy(false)}
  }

  return <div className="la-workspace la-doubt-admin">
    <h1>Doubt discussions</h1>
    <p>Review community questions and reply as an educator. Signed-in learners can join the same discussion.</p>
    {summary&&<div className="la-doubt-summary">{[['Total discussions',summary.total],['Pending questions',summary.pending],['Unanswered',summary.unanswered],['Resolved',summary.resolved],['Active this week',summary.active],['Reported posts',summary.reported],['Educator replies',summary.educator_replies]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>}
    {error && <p className="ad-error" role="alert">{error}</p>}
    {reports.length>0&&<section className="la-report-queue"><h2>Reported discussions</h2>{reports.map(report=><article key={report.id}><div><strong>{report.title}</strong><p>{report.reason} · {report.reporter} · {report.details}</p></div><div><button className="ad-btn" type="button" onClick={()=>void reviewReport(report,'dismissed')}>Dismiss</button><button className="ad-btn ad-btn-primary" type="button" onClick={()=>void reviewReport(report,'resolved')}>Resolve</button></div></article>)}</section>}
    <div className="la-filters">
      <label>Search<input className="ad-input" type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Question, lesson or reply" /></label>
      <label>Status<select className="ad-input" value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}><option value="">All statuses</option><option value="unanswered">Unanswered</option><option value="open">Needs a reply</option><option value="answered">Answered</option><option value="solved">Solved</option><option value="closed">Closed</option></select></label>
      <label>Course slug<input className="ad-input" value={course} onChange={event => { setCourse(event.target.value); setPage(1) }} /></label>
      <label>Lesson slug<input className="ad-input" value={lesson} onChange={event => { setLesson(event.target.value); setPage(1) }} /></label>
    </div>
    <div className="la-doubt-layout">
      <section aria-label="Community questions">
        {loading ? <p role="status">Loading discussion queue…</p> : rows.length ? rows.map(row => <button type="button" key={row.id} className={`la-doubt-row${selected?.id === row.id ? ' on' : ''}`} onClick={() => choose(row)}>
          <span><strong>{row.question_title || row.title}</strong><em>{row.status}</em></span>
          <span>{row.learner} · {row.course?.title || (row.concept ? row.concept : 'Community discussion')}</span>
          <small>{row.title}</small>
        </button>) : <p>No assigned discussions match these filters.</p>}
        <nav className="la-actions" aria-label="Doubt queue pages"><button type="button" className="ad-btn" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page}</span><button type="button" className="ad-btn" disabled={rows.length < 25 || loading} onClick={() => setPage(value => value + 1)}>Next</button></nav>
      </section>
      <section className="la-doubt-thread" aria-label="Selected discussion">
        {selected ? <><p className="ad-hint">{selected.learner} · {selected.course?.title || selected.concept} / {selected.title}</p><h2>{selected.question_title || selected.title}</h2><p className="la-doubt-question">{selected.question}</p><button type="button" className="ad-btn" onClick={()=>void toggleClosed()}>{selected.status==='closed'?'Reopen discussion':'Close discussion'}</button>{selected.can_delete&&<button type="button" className="ad-btn ad-btn-danger" disabled={busy} onClick={()=>void deleteQuestion()}>{busy?'Deleting…':'Delete question'}</button>}
          <div className="la-doubt-messages">{messages.map(message => <article className={message.author_role === 'educator' ? 'is-educator' : ''} key={message.id}>
            <header><strong>{message.author_name || (message.author_role === 'educator' ? 'Educator' : 'Learner')}</strong><time>{new Date(message.created_at).toLocaleString()}</time>{message.is_pinned && <em>Pinned answer</em>}</header>
            {editingMessage === message.id ? <div className="la-doubt-edit"><label>Edit educator answer<textarea className="ad-input" rows={4} minLength={10} maxLength={4000} value={editBody} onChange={event => setEditBody(event.target.value)} /></label><button type="button" className="ad-btn ad-btn-primary" disabled={busy} onClick={() => void saveEdit(message)}>Save revision</button><button type="button" className="ad-btn" onClick={() => setEditingMessage(null)}>Cancel</button></div> : <p>{message.body}</p>}
            {message.can_edit && editingMessage !== message.id && <button className="ad-btn" type="button" onClick={() => { setEditingMessage(message.id); setEditBody(message.body) }}>Edit answer</button>}
            {message.can_pin && <button className="ad-btn" type="button" onClick={() => void pin(message)}>{message.is_pinned ? 'Unpin' : 'Pin official answer'}</button>}
          </article>)}</div>
          <form className="la-doubt-reply" onSubmit={submitReply}>
            <label>Educator reply<textarea className="ad-input" rows={5} minLength={10} maxLength={4000} required value={reply} onChange={event => setReply(event.target.value)} placeholder="Write a clear answer students can use…" /></label>
            <button className="ad-btn ad-btn-primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reply'}</button>
          </form>
          {!!selected.replies?.length && <details><summary>Answer history</summary>{selected.replies.map(item => <article className="la-doubt-history" key={item.version}><strong>Revision {item.version}</strong><small>{item.reviewer || 'Educator'} · {new Date(item.created_at).toLocaleString()}</small><p>{item.answer}</p></article>)}</details>}
        </> : <p>Select a question to review its conversation.</p>}
      </section>
    </div>
  </div>
}
