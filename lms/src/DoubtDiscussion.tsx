import { useCallback, useEffect, useState, type FormEvent } from 'react'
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
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('latest')
  const [courseFilter,setCourseFilter]=useState('');const [lessonFilter,setLessonFilter]=useState('')
  const [mine,setMine]=useState(false);const [followed,setFollowed]=useState(false);const [bookmarked,setBookmarked]=useState(false)
  const [tab, setTab] = useState(params.get('tab') || 'all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showComposer, setShowComposer] = useState(false)
  const [title, setTitle] = useState(''); const [body, setBody] = useState('')
  const [discussionKind, setDiscussionKind] = useState<'community' | 'course_doubt'>('community')
  const [courseSlug, setCourseSlug] = useState(''); const [lessonSlug, setLessonSlug] = useState('')
  const [newCategory, setNewCategory] = useState('general'); const [files, setFiles] = useState<FileList | null>(null)
  const [followUp, setFollowUp] = useState(''); const [replyingTo, setReplyingTo] = useState<number | null>(null)
  const [replyFiles,setReplyFiles]=useState<FileList|null>(null)
  const [editingMessage,setEditingMessage]=useState<number|null>(null);const [editBody,setEditBody]=useState('')
  const [page, setPage] = useState(1)
  const requestedId = params.get('doubt')
  const requestedAnnouncement = params.get('announcement')

  const loadRows = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [discussionResult, announcementResult] = await Promise.all([
        api.get<Page<Doubt>>('/learning/discussions/', { params: { q: query, status, kind, category, sort, course:courseFilter, lesson:lessonFilter, mine:mine?'true':'', followed:followed?'true':'', bookmarked:bookmarked?'true':'', page } }),
        api.get<Page<Announcement>>('/learning/announcements/', { params: { q: query } }),
      ])
      setRows(discussionResult.data.results); setAnnouncements(announcementResult.data.results)
      const wanted = discussionResult.data.results.find(row => row.id === requestedId) || discussionResult.data.results[0] || null
      setSelected(current => current && discussionResult.data.results.some(row => row.id === current.id)
        ? discussionResult.data.results.find(row => row.id === current.id)! : wanted)
      setSelectedAnnouncement(current => current ? announcementResult.data.results.find(row => row.id === current.id) || null : null)
    } catch (cause) { setError(readError(cause)) } finally { setLoading(false) }
  }, [page, query, requestedId, status, kind, category, sort, courseFilter, lessonFilter, mine, followed, bookmarked])

  useEffect(() => { void api.get<CourseOption[]>('/learning/discussion-options/').then(({ data }) => setCourses(data)).catch(() => undefined) }, [])
  useEffect(() => { void loadRows() }, [loadRows])
  useEffect(()=>{
    const target=announcements.find(item=>String(item.id)===requestedAnnouncement)
    if(target&&selectedAnnouncement?.id!==target.id)void openAnnouncement(target)
  },[announcements,requestedAnnouncement,selectedAnnouncement?.id])
  useEffect(() => {
    if (!selected || tab === 'announcements') { setMessages([]); return }
    const id = selected.id
    api.get<Page<Message>>(`/learning/doubts/${id}/messages/`).then(({ data }) => setMessages(data.results)).catch(cause => setError(readError(cause)))
    api.get<Doubt>(`/learning/doubts/${id}/`).then(({ data }) => setSelected(current => current?.id === id ? { ...current, ...data } : current)).catch(cause => setError(readError(cause)))
  }, [selected?.id, selected?.reply_version, tab])

  function pick(row: Doubt) { setSelected(row); setSelectedAnnouncement(null); const next = new URLSearchParams(params); next.set('doubt', row.id); setParams(next, { replace: true }) }
  function changeTab(value: string) { setTab(value); const next = new URLSearchParams(params); next.set('tab', value); setParams(next, { replace: true }); setSelectedAnnouncement(null) }
  async function submitQuestion(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const data = new FormData(); data.set('request_key', crypto.randomUUID()); data.set('title', title); data.set('question', body)
      data.set('kind', discussionKind); data.set('category', newCategory)
      if (discussionKind === 'course_doubt') { data.set('course_slug', courseSlug); if (lessonSlug) data.set('lesson_slug', lessonSlug) }
      files && Array.from(files).forEach(file => data.append('attachments', file))
      const result = await api.post<Doubt>('/learning/discussions/', data)
      setTitle(''); setBody(''); setFiles(null); setShowComposer(false); setTab('discussions'); await loadRows(); pick(result.data)
    } catch (cause) { setError(readError(cause)) } finally { setBusy(false) }
  }
  async function sendMessage(event: FormEvent) {
    event.preventDefault(); if (!selected) return
    setBusy(true); setError('')
    try { const data=new FormData();data.set('body',followUp);if(replyingTo)data.set('parent_id',String(replyingTo));replyFiles&&Array.from(replyFiles).forEach(file=>data.append('attachments',file));await api.post(`/learning/doubts/${selected.id}/messages/`,data);setFollowUp('');setReplyFiles(null);setReplyingTo(null);await loadRows() }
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
    try { await api.post(`/learning/announcements/${item.id}/`, {}); setAnnouncements(rows => rows.map(row => row.id === item.id ? { ...row, is_read: true } : row)) }
    catch (cause) { setError(readError(cause)) }
  }
  const feedItems = [
    ...(tab==='all'||tab==='announcements'?announcements.map(item=>({type:'announcement' as const,item,date:item.published_at})):[]),
    ...(tab==='all'||tab==='discussions'?rows.map(item=>({type:'discussion' as const,item,date:item.last_activity||item.created_at})):[]),
  ].sort((a,b)=>{
    const aPinned=a.type==='announcement'&&a.item.is_pinned
    const bPinned=b.type==='announcement'&&b.item.is_pinned
    if(aPinned!==bPinned)return aPinned?-1:1
    return new Date(b.date).getTime()-new Date(a.date).getTime()
  })
  return <main className="lp-page lp-doubts lp-community">
    <header className="lp-heading"><div><p className="lp-eyebrow">LEARNING COMMUNITY</p><h1>Discussions &amp; announcements</h1><p className="lp-muted">Ask questions, exchange ideas and stay up to date with your learning community.</p></div>
      <button className="lp-button" onClick={() => { setShowComposer(true); changeTab('discussions') }}>＋ Start discussion</button></header>
    {error && <p className="lp-doubt-error" role="alert">{error}</p>}
    <nav className="lp-community-tabs" aria-label="Community sections">{[['all','All'],['discussions','Discussions'],['announcements','Announcements']].map(([value,label]) => <button key={value} className={tab===value?'active':''} onClick={() => changeTab(value)}>{label}{value==='announcements' && <span>{announcements.filter(x=>!x.is_read).length}</span>}</button>)}</nav>
    {showComposer && <form className="lp-panel lp-doubt-form lp-community-composer" onSubmit={submitQuestion}>
      <div className="lp-composer-heading"><div><p className="lp-eyebrow">NEW TOPIC</p><h2>Start a discussion</h2></div><button type="button" className="lp-text-button" onClick={() => setShowComposer(false)}>Close</button></div>
      <div className="lp-composer-grid"><label>Discussion type<select value={discussionKind} onChange={e=>{setDiscussionKind(e.target.value as typeof discussionKind);setCourseSlug('');setLessonSlug('')}}><option value="community">Community discussion</option><option value="course_doubt">Course doubt</option></select></label>
      <label>Category<select value={newCategory} onChange={e=>setNewCategory(e.target.value)}>{categories.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></label>
      {discussionKind==='course_doubt' && <><label>Enrolled course<select required value={courseSlug} onChange={e=>{setCourseSlug(e.target.value);setLessonSlug('')}}><option value="">Choose a course</option>{courses.map(course=><option key={course.slug} value={course.slug}>{course.title}</option>)}</select></label>
      <label>Lesson (optional)<select value={lessonSlug} onChange={e=>setLessonSlug(e.target.value)} disabled={!courseSlug}><option value="">Course-level question</option>{courses.find(c=>c.slug===courseSlug)?.lessons.map(lesson=><option key={lesson.slug} value={lesson.slug}>{lesson.title}</option>)}</select></label></>}</div>
      <label>Title<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="What would you like to discuss?" /></label>
      <RichComposer label="Details" value={body} onChange={setBody} placeholder="Explain the question or share what you have tried." />
      <label>Attachments <span className="lp-muted">Up to 5 files, 10 MB each</span><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv,.zip,.ipynb" onChange={e=>setFiles(e.target.files)} /></label>
      <p className="lp-muted">Discussions are visible to signed-in learners. Course doubts are limited to enrolled learners and their assigned educators.</p>
      <div className="lp-actions"><button className="lp-button" disabled={busy}>{busy?'Posting…':'Post discussion'}</button><button type="button" className="lp-button lp-secondary" onClick={()=>setShowComposer(false)}>Cancel</button></div>
    </form>}
    <div className="lp-doubt-filters" aria-label="Filter community posts">
      <label>Search<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder="Search topics, people or replies" /></label>
      {tab!=='announcements' && <><label>Type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="">All discussions</option><option value="community">Community</option><option value="course_doubt">Course doubts</option></select></label>
      <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></label>
      <label>Course<select value={courseFilter} onChange={e=>{setCourseFilter(e.target.value);setLessonFilter('')}}><option value="">All courses</option>{courses.map(course=><option key={course.slug} value={course.slug}>{course.title}</option>)}</select></label>
      <label>Lesson<select value={lessonFilter} onChange={e=>setLessonFilter(e.target.value)} disabled={!courseFilter}><option value="">All lessons</option>{courses.find(c=>c.slug===courseFilter)?.lessons.map(lesson=><option key={lesson.slug} value={lesson.slug}>{lesson.title}</option>)}</select></label>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Any status</option><option value="unanswered">Unanswered</option><option value="answered">Answered</option><option value="solved">Solved</option><option value="closed">Closed</option></select></label>
      <label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}><option value="latest">Latest</option><option value="active">Most active</option><option value="helpful">Most helpful</option><option value="replies">Most replies</option><option value="unanswered">Unanswered</option></select></label>
      <label className="lp-filter-check"><input type="checkbox" checked={mine} onChange={e=>setMine(e.target.checked)} /> My discussions</label>
      <label className="lp-filter-check"><input type="checkbox" checked={followed} onChange={e=>setFollowed(e.target.checked)} /> Followed</label>
      <label className="lp-filter-check"><input type="checkbox" checked={bookmarked} onChange={e=>setBookmarked(e.target.checked)} /> Saved</label></>}
    </div>
    <div className="lp-doubt-layout">
      <section className="lp-doubt-list" aria-label="Community feed">
        {loading ? <div className="lp-panel lp-community-loading" role="status">Loading the community…</div> : <>
          {feedItems.map(feed=>feed.type==='announcement'?<button key={`a-${feed.item.id}`} className={`lp-announcement-card${feed.item.is_read?'':' unread'}${feed.item.is_pinned?' pinned':''}`} onClick={()=>void openAnnouncement(feed.item)}><span className="lp-announcement-top"><b>OFFICIAL ANNOUNCEMENT</b>{feed.item.is_pinned&&<b>📌 PINNED</b>}</span><strong>{feed.item.title}</strong><span>{feed.item.body.replace(/<[^>]*>/g,' ').slice(0,150)}</span><small>{feed.item.author} · {feed.item.audience==='all'?'All students':feed.item.course?.title||feed.item.batch?.name} · {new Date(feed.item.published_at).toLocaleDateString()}</small></button>
          :<button className={`lp-doubt-row lp-community-row${selected?.id===feed.item.id?' is-selected':''}`} key={`d-${feed.item.id}`} onClick={()=>pick(feed.item)}>
            <span className="lp-doubt-row-top"><strong>{feed.item.question_title||feed.item.title}</strong><span className={`lp-doubt-status lp-doubt-${feed.item.status}`}>{feed.item.status}</span></span>
            <span className="lp-community-preview">{feed.item.question.replace(/<[^>]*>/g,' ').slice(0,180)}</span>
            <span className="lp-community-tags"><i>{feed.item.kind==='course_doubt'?'Course doubt':'Community'}</i><i>{feed.item.category.replaceAll('_',' ')}</i>{feed.item.course&&<i>{feed.item.course.title}{feed.item.concept?` · ${feed.item.title}`:''}</i>}</span>
            <span className="lp-doubt-row-bottom"><b>{feed.item.author_name||'Learner'}</b> · {feed.item.reply_count} replies · {feed.item.helpful_count} helpful · active {new Date(feed.item.last_activity||feed.item.created_at).toLocaleDateString()}</span>
          </button>)}
          {tab==='announcements'&&!announcements.length&&<p className="lp-panel lp-muted">No announcements have been published for your courses yet.</p>}
          {(tab==='all'||tab==='discussions')&&!rows.length&&<p className="lp-panel lp-muted">No discussions match these filters. Start a new topic to get the conversation going.</p>}
        </>}
        <div className="lp-actions"><button className="lp-button lp-secondary" disabled={page<=1} onClick={()=>setPage(value=>value-1)}>Previous</button><span>Page {page}</span><button className="lp-button lp-secondary" disabled={rows.length<25} onClick={()=>setPage(value=>value+1)}>Next</button></div>
      </section>
      <section className="lp-panel lp-doubt-thread" aria-label="Selected community item">
        {selectedAnnouncement ? <article className="lp-announcement-detail"><p className="lp-eyebrow">OFFICIAL ANNOUNCEMENT · {selectedAnnouncement.author_role}</p><h2>{selectedAnnouncement.title}</h2><p className="lp-muted">{selectedAnnouncement.author} · {new Date(selectedAnnouncement.published_at).toLocaleString()}</p><div className="lp-rich-content" dangerouslySetInnerHTML={{__html:selectedAnnouncement.body}} />{selectedAnnouncement.attachments.map(file=><a key={file.id} href={file.url}>{file.name}</a>)}</article>
        : selected ? <><p className="lp-eyebrow">{selected.kind==='course_doubt'?'COURSE DOUBT':'COMMUNITY DISCUSSION'} · {selected.category.replaceAll('_',' ')}</p><h2>{selected.question_title||selected.title}</h2><p className="lp-muted">{selected.author_name||'Learner'} · {new Date(selected.created_at).toLocaleString()} {selected.course&&` · ${selected.course.title}`}</p><div className="lp-rich-content" dangerouslySetInnerHTML={{__html:selected.question}} />
          <div className="lp-thread-actions"><button onClick={()=>void action(`/learning/discussions/${selected.id}/follow/`,selected.is_following?'delete':'post')}>{selected.is_following?'Following ✓':'Follow'}</button><button onClick={()=>void action(`/learning/discussions/${selected.id}/bookmark/`,selected.is_bookmarked?'delete':'post')}>{selected.is_bookmarked?'Saved ✓':'Save'}</button><button onClick={()=>{const reason=window.prompt('Why are you reporting this discussion?');if(reason)void action(`/learning/discussions/${selected.id}/report/`,'post',{reason:'other',details:reason})}}>Report</button>{selected.can_manage_status&&<button onClick={()=>void toggleClosed()}>{selected.status==='closed'?'Reopen discussion':'Close discussion'}</button>}<span>{selected.reply_count} replies · {selected.helpful_count} helpful</span></div>
          <div className="lp-message-thread">{messages.filter(m=>!m.is_deleted).map(message=><article className={`lp-thread-message lp-message-${message.author_role}${message.is_pinned?' is-pinned':''}${message.is_accepted?' is-accepted':''}`} key={message.id} style={{marginLeft:message.parent_id?24:0}}>
            <div className="lp-thread-meta"><strong>{message.author_name||'Learner'}</strong><span>{message.author_role==='educator'?'Educator':'Learner'}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>{message.is_pinned&&<span className="lp-doubt-status">Pinned answer</span>}{message.is_accepted&&<span className="lp-doubt-status">Accepted answer</span>}</div>
            {editingMessage===message.id?<div className="lp-message-edit"><RichComposer label="Edit your reply" value={editBody} onChange={setEditBody} placeholder="Update your reply…" /><div className="lp-thread-actions"><button onClick={()=>void saveMessage(message)} disabled={busy}>Save edit</button><button onClick={()=>setEditingMessage(null)}>Cancel</button></div></div>:<div className="lp-rich-content" dangerouslySetInnerHTML={{__html:message.body}} />}
            {message.attachments?.map(file=><a key={file.id} href={file.url}>{file.name}</a>)}
            {!!message.edit_history?.length&&<details className="lp-doubt-history"><summary>Edited reply history</summary>{message.edit_history.map((revision,index)=><article key={`${message.id}-${index}`}><strong>{revision.editor||'Participant'}</strong> · {new Date(revision.created_at).toLocaleString()}<div className="lp-rich-content" dangerouslySetInnerHTML={{__html:revision.body}} /></article>)}</details>}
            <div className="lp-thread-actions">{message.can_vote&&<button onClick={()=>void vote(message)}>{message.helpful_by_me?'Helpful ✓':'Helpful'} · {message.helpful_count}</button>}{selected.can_reply&&<button onClick={()=>setReplyingTo(message.id)}>Reply</button>}{message.can_accept&&<button onClick={()=>void action(`/learning/doubt-messages/${message.id}/accept/`,'post')}>Accept answer</button>}{message.can_edit&&<button onClick={()=>{setEditingMessage(message.id);setEditBody(message.body)}}>Edit</button>}{message.can_delete&&<button onClick={()=>void deleteMessage(message)}>Delete</button>}</div>
          </article>)}</div>
          {selected.can_reply&&!['closed'].includes(selected.status)&&<form className="lp-doubt-reply" onSubmit={sendMessage}><RichComposer label={replyingTo?'Reply to selected message':'Join the discussion'} value={followUp} onChange={setFollowUp} placeholder="Share a useful explanation or follow-up…" /><label className="lp-reply-files">Attachments<input type="file" multiple onChange={e=>setReplyFiles(e.target.files)} /></label>{replyingTo&&<button type="button" className="lp-text-button" onClick={()=>setReplyingTo(null)}>Clear reply target</button>}<button className="lp-button" disabled={busy}>{busy?'Posting…':'Post reply'}</button></form>}
        </> : <div className="lp-doubt-empty"><h2>Welcome to the learning community</h2><p className="lp-muted">Choose a topic or announcement to read the full conversation.</p></div>}
      </section>
    </div>
  </main>
}
