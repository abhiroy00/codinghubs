import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../frontend/src/lib/api'
import './doubt-discussion.css'

type CourseOption = { slug: string; title: string; lessons: { slug: string; title: string }[] }
type Doubt = {
  id: string; concept: string; title: string; question_title: string; question: string; kind: 'community' | 'course_doubt'
  category: string; visibility: 'private' | 'public'; status: string; created_at: string; last_activity: string
  answer: string; reply_version: number; author_name: string; reply_count: number; helpful_count: number
  is_following: boolean; is_bookmarked: boolean; is_resolved: boolean; is_pinned: boolean; accepted_message_id?: number | null
  can_manage_status?:boolean
  course?: { slug: string; title: string } | null; can_reply?: boolean
  replies?: { version: number; answer: string; reviewer?: string | null; created_at: string }[]
}
type Message = {
  id: number; kind: string; body: string; author_name?: string | null; author_role: string; parent_id?: number | null
  created_at: string; updated_at: string; is_pinned: boolean; helpful_count: number; helpful_by_me: boolean
  can_edit: boolean; can_pin: boolean; can_vote: boolean; can_accept: boolean; is_accepted: boolean; is_deleted:boolean
  can_delete:boolean
  attachments?: { id: number; name: string; url: string }[]
  edit_history?:{body:string;editor:string|null;created_at:string}[]
}
type Announcement = {
  id: number; title: string; body: string; author: string; author_role: string; audience: string
  course?: { title: string } | null; batch?: { name: string } | null; published_at: string
  expires_at?: string | null; is_pinned: boolean; is_read: boolean; attachments: { id: number; name: string; url: string }[]
}
type Page<T> = { count: number; next: string | null; previous: string | null; results: T[]; can_manage?: boolean }
const categories = ['general', 'python', 'javascript', 'java', 'sql', 'data_science', 'ai_genai', 'projects', 'career', 'interview', 'other']
const readError = (error: unknown) => {
  const data = (error as { response?: { data?: unknown } })?.response?.data
  if (data && typeof data === 'object') return Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(' ') : String(v)}`).join(' ')
  return 'This action could not be completed. Refresh and try again.'
}

function RichComposer({value,onChange,label,placeholder}:{value:string;onChange:(value:string)=>void;label:string;placeholder:string}) {
  const [editor,setEditor]=useState<HTMLDivElement|null>(null)
  useEffect(()=>{if(editor&&editor.innerHTML!==value)editor.innerHTML=value},[editor,value])
  function command(name:'bold'|'italic'|'insertUnorderedList'|'insertOrderedList') { editor?.focus(); document.execCommand(name) }
  function codeBlock(){editor?.focus();document.execCommand('insertHTML',false,'<pre><code>code goes here</code></pre><p></p>')}
  return <div className="lp-rich-editor"><span className="lp-rich-editor-label">{label}</span><div className="lp-rich-toolbar" role="toolbar" aria-label="Formatting options">
    <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('bold')} aria-label="Bold"><b>B</b></button>
    <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('italic')} aria-label="Italic"><i>I</i></button>
    <button type="button" onMouseDown={event=>event.preventDefault()} onClick={()=>command('insertUnorderedList')} aria-label="Bulleted list">• List</button>
    <button type="button" onMouseDown={event=>event.preventDefault()} onClick={codeBlock}>＋ Code block</button>
  </div><div ref={setEditor} className="lp-rich-input" contentEditable role="textbox" aria-multiline="true" aria-label={label} data-placeholder={placeholder} onInput={event=>onChange(event.currentTarget.innerHTML)} /></div>
}

export function StudentDiscussions() { return <DoubtWorkspace /> }

function DoubtWorkspace() {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState<Doubt[]>([])
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [selected, setSelected] = useState<Doubt | null>(null)
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null)
  const initialTab = ['questions', 'discussions', 'announcements'].includes(params.get('tab') || '') ? params.get('tab')! : 'all'
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState(() => initialTab === 'questions' ? 'course_doubt' : initialTab === 'discussions' && !params.get('doubt') ? 'community' : '')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<'latest' | 'popular'>('latest')
  const [courseFilter,setCourseFilter]=useState('');const [lessonFilter,setLessonFilter]=useState('')
  const [mine,setMine]=useState(false);const [followed,setFollowed]=useState(false);const [bookmarked,setBookmarked]=useState(false)
  const [tab, setTab] = useState(initialTab)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showComposer, setShowComposer] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [title, setTitle] = useState(''); const [body, setBody] = useState('')
  const [discussionKind, setDiscussionKind] = useState<'community' | 'course_doubt'>('community')
  const [courseSlug, setCourseSlug] = useState(''); const [lessonSlug, setLessonSlug] = useState('')
  const [newCategory, setNewCategory] = useState('general'); const [files, setFiles] = useState<FileList | null>(null)
  const [followUp, setFollowUp] = useState(''); const [replyingTo, setReplyingTo] = useState<number | null>(null)
  const [replyFiles,setReplyFiles]=useState<FileList|null>(null)
  const [editingMessage,setEditingMessage]=useState<number|null>(null);const [editBody,setEditBody]=useState('')
  const [page, setPage] = useState(1)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const requestedId = params.get('doubt')
  const requestedAnnouncement = params.get('announcement')
  const detailMode = Boolean(requestedId || requestedAnnouncement)

  const visibleKind = kind || (tab === 'questions' ? 'course_doubt' : '')

  const loadRows = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [discussionResult, announcementResult] = await Promise.all([
        api.get<Page<Doubt>>('/learning/discussions/', { params: { q: query, status, kind: visibleKind, category, sort: sort === 'popular' ? 'helpful' : 'latest', course:courseFilter, lesson:lessonFilter, mine:mine?'true':'', followed:followed?'true':'', bookmarked:bookmarked?'true':'', page } }),
        api.get<Page<Announcement>>('/learning/announcements/', { params: { q: query } }),
      ])
      setRows(discussionResult.data.results); setAnnouncements(announcementResult.data.results)
      const wanted = discussionResult.data.results.find(row => row.id === requestedId) || discussionResult.data.results[0] || null
      setSelected(current => current && discussionResult.data.results.some(row => row.id === current.id)
        ? discussionResult.data.results.find(row => row.id === current.id)! : wanted)
      setSelectedAnnouncement(current => current ? announcementResult.data.results.find(row => row.id === current.id) || null : null)
    } catch (cause) { setError(readError(cause)) } finally { setLoading(false) }
  }, [page, query, requestedId, status, visibleKind, category, sort, courseFilter, lessonFilter, mine, followed, bookmarked])

  useEffect(() => { void api.get<CourseOption[]>('/learning/discussion-options/').then(({ data }) => setCourses(data)).catch(() => undefined) }, [])
  useEffect(() => { void loadRows() }, [loadRows])
  useEffect(()=>{
    const target=announcements.find(item=>String(item.id)===requestedAnnouncement)
    if(target&&selectedAnnouncement?.id!==target.id)void openAnnouncement(target)
  },[announcements,requestedAnnouncement,selectedAnnouncement?.id])
  useEffect(() => {
    if (!selected || tab === 'announcements' || !requestedId) { setMessages([]); return }
    const id = selected.id
    let active = true
    setMessagesLoading(true)
    Promise.all([
      api.get<Page<Message>>(`/learning/doubts/${id}/messages/`),
      api.get<Doubt>(`/learning/doubts/${id}/`),
    ]).then(([messageResult, doubtResult]) => {
      if (!active) return
      setMessages(messageResult.data.results)
      setSelected(current => current?.id === id ? { ...current, ...doubtResult.data } : current)
    }).catch(cause => { if (active) setError(readError(cause)) }).finally(() => { if (active) setMessagesLoading(false) })
    return () => { active = false }
  }, [selected?.id, selected?.reply_version, tab, requestedId])

  function pick(row: Doubt) { setSelected(row); setSelectedAnnouncement(null); const next = new URLSearchParams(params); next.set('doubt', row.id); next.delete('announcement'); setParams(next) }
  function changeTab(value: string) {
    setTab(value); setKind(value === 'discussions' ? 'community' : value === 'questions' ? 'course_doubt' : '')
    setSelected(null); setSelectedAnnouncement(null); setMessages([]); setPage(1)
    const next = new URLSearchParams(params); next.set('tab', value); next.delete('doubt'); next.delete('announcement'); setParams(next)
  }
  function closeDetail() {
    setSelected(null); setSelectedAnnouncement(null); setMessages([])
    const next = new URLSearchParams(params); next.delete('doubt'); next.delete('announcement'); setParams(next)
  }
  async function submitQuestion(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const data = new FormData(); data.set('request_key', crypto.randomUUID()); data.set('title', title); data.set('question', body)
      data.set('kind', discussionKind); data.set('category', newCategory)
      if (discussionKind === 'course_doubt') { data.set('course_slug', courseSlug); if (lessonSlug) data.set('lesson_slug', lessonSlug) }
      files && Array.from(files).forEach(file => data.append('attachments', file))
      const result = await api.post<Doubt>('/learning/discussions/', data)
      setTitle(''); setBody(''); setFiles(null); setShowComposer(false); setTab('discussions'); setKind('');
      const next = new URLSearchParams(params); next.set('tab', 'discussions'); next.set('doubt', result.data.id); next.delete('announcement'); setParams(next)
      setSelected(result.data); setSelectedAnnouncement(null); await loadRows()
    } catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }
  async function sendMessage(event: FormEvent) {
    event.preventDefault(); if (!selected) return
    setBusy(true); setError('')
    try { const data=new FormData();data.set('body',followUp);if(replyingTo)data.set('parent_id',String(replyingTo));replyFiles&&Array.from(replyFiles).forEach(file=>data.append('attachments',file));await api.post(`/learning/doubts/${selected.id}/messages/`,data);setFollowUp('');setReplyFiles(null);setReplyingTo(null);const [{data:messageData},{data:doubtData}]=await Promise.all([api.get<Page<Message>>(`/learning/doubts/${selected.id}/messages/`),api.get<Doubt>(`/learning/doubts/${selected.id}/`)]);setMessages(messageData.results);setSelected(current=>current?.id===selected.id?{...current,...doubtData}:current);await loadRows() }
    catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }
  async function action(url: string, method: 'post' | 'delete', payload?: unknown) {
    try { method === 'post' ? await api.post(url, payload || {}) : await api.delete(url); await loadRows() }
    catch (cause) { setError(readError(cause)) }
  }
  async function toggleClosed(){if(!selected)return;try{await api.patch(`/learning/doubts/${selected.id}/`,{is_closed:selected.status!=='closed'});await loadRows()}catch(cause){setError(readError(cause))}}
  async function vote(message: Message) {
    try { const result = message.helpful_by_me ? await api.delete<Message>(`/learning/doubt-messages/${message.id}/vote/`) : await api.post<Message>(`/learning/doubt-messages/${message.id}/vote/`); setMessages(rows => rows.map(row => row.id === message.id ? result.data : row)) }
    catch (cause) { setError(readError(cause)) }
  }
  async function saveMessage(message:Message){try{await api.patch(`/learning/doubt-messages/${message.id}/`,{body:editBody});const {data}=await api.get<Page<Message>>(`/learning/doubts/${selected?.id}/messages/`);setMessages(data.results);setEditingMessage(null);setEditBody('')}catch(cause){setError(readError(cause))}}
  async function deleteMessage(message:Message){if(!window.confirm('Remove your reply? Its revision history will be preserved.'))return;try{await api.delete(`/learning/doubt-messages/${message.id}/`);const {data}=await api.get<Page<Message>>(`/learning/doubts/${selected?.id}/messages/`);setMessages(data.results)}catch(cause){setError(readError(cause))}}
  async function openAnnouncement(item: Announcement) {
    setSelectedAnnouncement(item); setSelected(null)
    const next = new URLSearchParams(params); next.set('announcement', String(item.id)); next.delete('doubt'); setParams(next)
    try { await api.post(`/learning/announcements/${item.id}/`, {}); setAnnouncements(rows => rows.map(row => row.id === item.id ? { ...row, is_read: true } : row)) }
    catch (cause) { setError(readError(cause)) }
  }
  const feedItems = useMemo(() => {
    const discussionItems = tab === 'all' || tab === 'questions' || tab === 'discussions'
      ? rows.map(item => ({ type: 'discussion' as const, item, date: item.last_activity || item.created_at })) : []
    const announcementItems = tab === 'all' || tab === 'announcements'
      ? announcements.map(item => ({ type: 'announcement' as const, item, date: item.published_at })) : []
    if (sort === 'popular' && tab === 'all') {
      return [...announcementItems.filter(item => item.item.is_pinned), ...discussionItems,
        ...announcementItems.filter(item => !item.item.is_pinned)]
    }
    return [...announcementItems, ...discussionItems].sort((a, b) => {
      const aPinned = a.type === 'announcement' && a.item.is_pinned
      const bPinned = b.type === 'announcement' && b.item.is_pinned
      if (aPinned !== bPinned) return aPinned ? -1 : 1
      return new Date(b.date).getTime() - new Date(a.date).getTime()
    })
  }, [announcements, rows, sort, tab])

  const tabs = [
    { id: 'all', label: 'For You' }, { id: 'questions', label: 'Questions' },
    { id: 'discussions', label: 'Discussions' }, { id: 'announcements', label: 'Announcements' },
  ]
  const authorInitials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'L'
  const formatDate = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

  return <main className={`lp-page lp-doubts lp-community${detailMode ? ' is-detail' : ''}`}>
    {detailMode ? <>
      <button type="button" className="lp-community-back" onClick={closeDetail}>← <span>Back to community</span></button>
      {error && <p className="lp-doubt-error" role="alert">{error}</p>}
      {selectedAnnouncement ? <article className="lp-community-detail lp-announcement-detail">
        <div className="lp-detail-kicker"><span className="lp-community-official">Announcement</span>{selectedAnnouncement.is_pinned && <span className="lp-community-pin">Pinned</span>}</div>
        <h1>{selectedAnnouncement.title}</h1><p className="lp-muted">{selectedAnnouncement.author} · {formatDate(selectedAnnouncement.published_at)} · {selectedAnnouncement.audience === 'all' ? 'All students' : selectedAnnouncement.course?.title || selectedAnnouncement.batch?.name}</p>
        <div className="lp-rich-content" dangerouslySetInnerHTML={{ __html: selectedAnnouncement.body }} />
        {selectedAnnouncement.attachments.map(file => <a key={file.id} href={file.url}>{file.name}</a>)}
      </article> : selected ? <article className="lp-community-detail">
        <div className="lp-detail-kicker"><span className="lp-community-category">{selected.category.replaceAll('_', ' ')}</span><span>{selected.kind === 'course_doubt' ? 'Question' : 'Discussion'}</span>{selected.status !== 'open' && <span className={`lp-doubt-status lp-doubt-${selected.status}`}>{selected.status}</span>}</div>
        <h1>{selected.question_title || selected.title}</h1>
        <div className="lp-community-author"><span className="lp-community-avatar" aria-hidden="true">{authorInitials(selected.author_name || 'Learner')}</span><div><strong>{selected.author_name || 'Learner'}</strong><span>{formatDate(selected.created_at)}{selected.course ? ` · ${selected.course.title}` : ''}</span></div></div>
        <div className="lp-rich-content lp-community-post-body" dangerouslySetInnerHTML={{ __html: selected.question }} />
        {selected.replies?.map((reply, index) => <div className="lp-community-revision" key={`${reply.version}-${index}`}><span>Educator response · {reply.reviewer || 'Educator'} · {formatDate(reply.created_at)}</span><div className="lp-rich-content" dangerouslySetInnerHTML={{ __html: reply.answer }} /></div>)}
        <div className="lp-community-detail-actions"><span>{selected.reply_count} replies</span><span>{selected.helpful_count} helpful</span><button onClick={() => void action(`/learning/discussions/${selected.id}/follow/`, selected.is_following ? 'delete' : 'post')}>{selected.is_following ? 'Following' : 'Follow'}</button><button onClick={() => void action(`/learning/discussions/${selected.id}/bookmark/`, selected.is_bookmarked ? 'delete' : 'post')}>{selected.is_bookmarked ? 'Saved' : 'Save'}</button><button onClick={() => { const reason = window.prompt('Why are you reporting this discussion?'); if (reason) void action(`/learning/discussions/${selected.id}/report/`, 'post', { reason: 'other', details: reason }) }}>Report</button>{selected.can_manage_status && <button onClick={() => void toggleClosed()}>{selected.status === 'closed' ? 'Reopen' : 'Close discussion'}</button>}</div>
        {messagesLoading ? <div className="lp-community-replies-skeleton" role="status" aria-label="Loading replies"><i /><i /></div> : <div className="lp-message-thread" aria-label="Replies">{messages.filter(message => !message.is_deleted).map(message => <article className={`lp-thread-message lp-message-${message.author_role}${message.parent_id ? ' is-nested' : ''}${message.is_pinned ? ' is-pinned' : ''}${message.is_accepted ? ' is-accepted' : ''}`} key={message.id}>
          <div className="lp-community-author"><span className="lp-community-avatar" aria-hidden="true">{authorInitials(message.author_name || 'Learner')}</span><div><strong>{message.author_name || 'Learner'}</strong><span>{message.author_role === 'educator' ? 'Educator' : 'Learner'} · {formatDate(message.created_at)}</span></div>{message.is_pinned && <span className="lp-doubt-status">Pinned answer</span>}{message.is_accepted && <span className="lp-doubt-status">Accepted answer</span>}</div>
          {editingMessage === message.id ? <div className="lp-message-edit"><RichComposer label="Edit your reply" value={editBody} onChange={setEditBody} placeholder="Update your reply…" /><div className="lp-thread-actions"><button onClick={() => void saveMessage(message)} disabled={busy}>Save edit</button><button onClick={() => setEditingMessage(null)}>Cancel</button></div></div> : <div className="lp-rich-content" dangerouslySetInnerHTML={{ __html: message.body }} />}
          {message.attachments?.map(file => <a key={file.id} href={file.url}>{file.name}</a>)}
          {!!message.edit_history?.length && <details className="lp-doubt-history"><summary>Edited reply history</summary>{message.edit_history.map((revision, index) => <article key={`${message.id}-${index}`}><strong>{revision.editor || 'Participant'}</strong> · {formatDate(revision.created_at)}<div className="lp-rich-content" dangerouslySetInnerHTML={{ __html: revision.body }} /></article>)}</details>}
          <div className="lp-thread-actions">{message.can_vote && <button onClick={() => void vote(message)}>{message.helpful_by_me ? 'Helpful ✓' : 'Helpful'} · {message.helpful_count}</button>}{selected.can_reply && <button onClick={() => setReplyingTo(message.id)}>Reply</button>}{message.can_accept && <button onClick={() => void action(`/learning/doubt-messages/${message.id}/accept/`, 'post')}>Accept answer</button>}{message.can_edit && <button onClick={() => { setEditingMessage(message.id); setEditBody(message.body) }}>Edit</button>}{message.can_delete && <button onClick={() => void deleteMessage(message)}>Delete</button>}</div>
        </article>)}</div>}
        {selected.can_reply && selected.status !== 'closed' && <form className="lp-doubt-reply" onSubmit={sendMessage}><RichComposer label={replyingTo ? 'Reply to selected message' : 'Join the discussion'} value={followUp} onChange={setFollowUp} placeholder="Share a useful explanation or follow-up…" /><label className="lp-reply-files">Attachments<input type="file" multiple onChange={event => setReplyFiles(event.target.files)} /></label>{replyingTo && <button type="button" className="lp-text-button" onClick={() => setReplyingTo(null)}>Clear reply target</button>}<button className="lp-button" disabled={busy}>{busy ? 'Posting…' : 'Post reply'}</button></form>}
      </article> : <div className="lp-community-detail-empty" role="status">Loading discussion…</div>}
    </> : <>
      <header className="lp-community-header"><div><p className="lp-eyebrow">CODING HUB · LEARN TOGETHER</p><h1>Learning Community</h1><p className="lp-muted">Ask questions, share what you’re learning, and help each other grow.</p></div><button className="lp-button" aria-label={showComposer ? 'Close composer' : 'Start discussion · Create Post'} onClick={() => setShowComposer(value => !value)}>{showComposer ? 'Close composer' : '＋ Create Post'}</button></header>
      {error && <p className="lp-doubt-error" role="alert">{error}</p>}
      <nav className="lp-community-tabs" aria-label="Community sections">{tabs.map(item => <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} aria-current={tab === item.id ? 'page' : undefined} onClick={() => changeTab(item.id)}>{item.label}{item.id === 'announcements' && announcements.some(item => !item.is_read) && <span>{announcements.filter(item => !item.is_read).length}</span>}</button>)}</nav>
      {showComposer && <form className="lp-panel lp-doubt-form lp-community-composer" onSubmit={submitQuestion}>
        <div className="lp-composer-heading"><div><p className="lp-eyebrow">NEW POST</p><h2>Start a discussion</h2></div><button type="button" className="lp-text-button" onClick={() => setShowComposer(false)}>Close</button></div>
        <div className="lp-composer-grid"><label>Post type<select value={discussionKind} onChange={event => { setDiscussionKind(event.target.value as typeof discussionKind); setCourseSlug(''); setLessonSlug('') }}><option value="community">Discussion</option><option value="course_doubt">Question</option></select></label><label>Category<select value={newCategory} onChange={event => setNewCategory(event.target.value)}>{categories.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>
          {discussionKind === 'course_doubt' && <><label>Enrolled course<select required value={courseSlug} onChange={event => { setCourseSlug(event.target.value); setLessonSlug('') }}><option value="">Choose a course</option>{courses.map(course => <option key={course.slug} value={course.slug}>{course.title}</option>)}</select></label><label>Lesson (optional)<select value={lessonSlug} onChange={event => setLessonSlug(event.target.value)} disabled={!courseSlug}><option value="">Course-level question</option>{courses.find(course => course.slug === courseSlug)?.lessons.map(lesson => <option key={lesson.slug} value={lesson.slug}>{lesson.title}</option>)}</select></label></>}
        </div>
        <label>Title<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} placeholder="What would you like to share?" /></label><RichComposer label="Details" value={body} onChange={setBody} placeholder="Add context, details, or what you have tried…" />
        <label>Attachments <span className="lp-muted">Up to 5 files, 10 MB each</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv,.zip,.ipynb" onChange={event => setFiles(event.target.files)} /></label>
        <p className="lp-muted">Posts are visible to signed-in learners. Course questions are limited to enrolled learners and assigned educators.</p><div className="lp-actions"><button className="lp-button" aria-label="Post discussion" disabled={busy}>{busy ? 'Posting…' : 'Publish post'}</button><button type="button" className="lp-button lp-secondary" onClick={() => setShowComposer(false)}>Cancel</button></div>
      </form>}
      <div className="lp-community-toolbar"><label className="lp-community-search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search community" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Search the community" /></label><div className="lp-community-toolbar-actions"><label className="lp-community-sort">Sort<select aria-label="Sort posts" value={sort} onChange={event => setSort(event.target.value as 'latest' | 'popular')}><option value="latest">Latest</option><option value="popular">Popular</option></select></label><button type="button" className="lp-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(value => !value)}>Filters{[status, category, courseFilter, lessonFilter, mine ? 'mine' : '', followed ? 'followed' : '', bookmarked ? 'saved' : ''].filter(Boolean).length > 0 && <span>{[status, category, courseFilter, lessonFilter, mine ? 'mine' : '', followed ? 'followed' : '', bookmarked ? 'saved' : ''].filter(Boolean).length}</span>}</button></div></div>
      {filtersOpen && <div className="lp-community-filter-drawer" aria-label="Advanced filters"><label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="">Any status</option><option value="unanswered">Unanswered</option><option value="answered">Answered</option><option value="solved">Solved</option><option value="closed">Closed</option></select></label><label>Category<select value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{categories.map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label><label>Course<select value={courseFilter} onChange={event => { setCourseFilter(event.target.value); setLessonFilter('') }}><option value="">All courses</option>{courses.map(course => <option key={course.slug} value={course.slug}>{course.title}</option>)}</select></label><label>Lesson<select value={lessonFilter} onChange={event => setLessonFilter(event.target.value)} disabled={!courseFilter}><option value="">All lessons</option>{courses.find(course => course.slug === courseFilter)?.lessons.map(lesson => <option key={lesson.slug} value={lesson.slug}>{lesson.title}</option>)}</select></label><label className="lp-filter-check"><input type="checkbox" checked={mine} onChange={event => setMine(event.target.checked)} /> My posts</label><label className="lp-filter-check"><input type="checkbox" checked={followed} onChange={event => setFollowed(event.target.checked)} /> Following</label><label className="lp-filter-check"><input type="checkbox" checked={bookmarked} onChange={event => setBookmarked(event.target.checked)} /> Saved</label></div>}
      <section className="lp-community-feed" aria-label="Community posts" aria-busy={loading}>
        {loading ? <div className="lp-community-skeleton" role="status" aria-label="Loading community posts">{[0, 1, 2, 3].map(item => <div key={item}><i /><span /><span /><span /></div>)}</div> : feedItems.length ? <>{feedItems.map(feed => feed.type === 'announcement' ? <article key={`announcement-${feed.item.id}`} className={`lp-community-post lp-community-post-announcement${feed.item.is_pinned ? ' is-pinned' : ''}`}>
          <div className="lp-community-post-meta"><span className="lp-community-avatar lp-community-avatar-official" aria-hidden="true">CH</span><div><strong>{feed.item.author}</strong><span>Coding Hub · {formatDate(feed.item.published_at)}</span></div>{feed.item.is_pinned && <span className="lp-community-pin">Pinned</span>}<span className="lp-community-official">Announcement</span></div>
          <button type="button" className="lp-community-post-title" onClick={() => void openAnnouncement(feed.item)}>{feed.item.title}</button><p className="lp-community-post-preview">{feed.item.body.replace(/<[^>]*>/g, ' ').slice(0, 220)}</p><div className="lp-community-post-footer"><span>{feed.item.audience === 'all' ? 'All students' : feed.item.course?.title || feed.item.batch?.name}</span><button type="button" onClick={() => void openAnnouncement(feed.item)}>Read announcement →</button></div>
        </article> : <article key={`discussion-${feed.item.id}`} className="lp-community-post">
          <div className="lp-community-post-meta"><span className="lp-community-avatar" aria-hidden="true">{authorInitials(feed.item.author_name || 'Learner')}</span><div><strong>{feed.item.author_name || 'Learner'}</strong><span>{formatDate(feed.item.created_at)}{feed.item.course ? ` · ${feed.item.course.title}` : ''}</span></div><span className="lp-community-category">{feed.item.category.replaceAll('_', ' ')}</span>{feed.item.status !== 'open' && <span className={`lp-doubt-status lp-doubt-${feed.item.status}`}>{feed.item.status}</span>}</div>
          <button type="button" className="lp-community-post-title" onClick={() => pick(feed.item)}>{feed.item.question_title || feed.item.title}</button><p className="lp-community-post-preview">{feed.item.question.replace(/<[^>]*>/g, ' ').slice(0, 240)}</p><div className="lp-community-post-footer"><div className="lp-community-tags"><i>{feed.item.kind === 'course_doubt' ? 'Question' : 'Discussion'}</i>{feed.item.course && <i>{feed.item.course.title}</i>}</div><div><span>{feed.item.reply_count} replies</span><span>{feed.item.helpful_count} helpful</span><time dateTime={feed.item.last_activity || feed.item.created_at}>{formatDate(feed.item.last_activity || feed.item.created_at)}</time><button type="button" onClick={() => pick(feed.item)}>Open discussion →</button></div></div>
        </article>)}</> : <div className="lp-community-empty"><span aria-hidden="true">✦</span><h2>{query ? 'No matching posts' : tab === 'announcements' ? 'No announcements yet' : 'Your community starts here'}</h2><p>{query ? 'Try another search or clear filters to see more posts.' : 'Start a conversation, ask a question, or share what you are learning.'}</p>{!query && <button className="lp-button" onClick={() => setShowComposer(true)}>Create the first post</button>}</div>}
        {!loading && (rows.length > 0 || page > 1) && <div className="lp-community-pagination"><button className="lp-button lp-secondary" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page}</span><button className="lp-button lp-secondary" disabled={rows.length < 25} onClick={() => setPage(value => value + 1)}>Next</button></div>}
      </section>
    </>}
  </main>
}
