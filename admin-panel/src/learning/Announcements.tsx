import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { learningApi, type Paged } from '../api'
import './learning-admin.css'

type Announcement = { id:number; title:string; body:string; audience:string; course?:{title:string}|null; batch?:{name:string}|null; published_at:string|null; expires_at:string|null; is_pinned:boolean; author:string; attachments:{id:number;name:string}[] }
type Options = {courses:{slug:string;title:string}[];batches:{id:number;name:string;course:string}[];can_announce_to_all:boolean}
const errText = (error:unknown) => {
  const data=(error as {response?:{data?:unknown}})?.response?.data
  if(data&&typeof data==='object') return Object.entries(data).map(([k,v])=>`${k}: ${Array.isArray(v)?v.join(' '):String(v)}`).join(' ')
  return 'Could not complete the request. Check your access and retry.'
}

export function Announcements() {
  const [rows,setRows]=useState<Announcement[]>([]); const [title,setTitle]=useState(''); const [body,setBody]=useState('')
  const [audience,setAudience]=useState('course'); const [course,setCourse]=useState(''); const [batch,setBatch]=useState('')
  const [expires,setExpires]=useState(''); const [pinned,setPinned]=useState(false); const [files,setFiles]=useState<FileList|null>(null)
  const [options,setOptions]=useState<Options>({courses:[],batches:[],can_announce_to_all:false})
  const [editing,setEditing]=useState<number|null>(null);const [editTitle,setEditTitle]=useState('');const [editBody,setEditBody]=useState('')
  const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [notice,setNotice]=useState('')
  const load=useCallback(async()=>{setLoading(true);try{const {data}=await learningApi.get<Paged<Announcement>>('/learning/announcements/',{manage:1});setRows(data.results)}catch(e){setError(errText(e))}finally{setLoading(false)}},[])
  useEffect(()=>{void load()},[load])
  useEffect(()=>{learningApi.get<Options>('/learning/announcements/options/').then(({data})=>{setOptions(data);if(!data.can_announce_to_all)setAudience('course')}).catch(e=>setError(errText(e)))},[])
  async function create(event:FormEvent){event.preventDefault();setBusy(true);setError('');setNotice('')
    try{const data=new FormData();data.set('title',title);data.set('body',body);data.set('audience',audience);if(course)data.set('course',course);if(batch)data.set('batch',batch);if(expires)data.set('expires_at',new Date(expires).toISOString());data.set('is_pinned',String(pinned));files&&Array.from(files).forEach(file=>data.append('attachments',file));await learningApi.post('/learning/announcements/',data);setTitle('');setBody('');setCourse('');setBatch('');setExpires('');setFiles(null);setNotice('Announcement published.');await load()}catch(e){setError(errText(e))}finally{setBusy(false)}}
  async function update(row:Announcement,payload:Record<string,unknown>){setError('');try{await learningApi.patch(`/learning/announcements/${row.id}/`,payload);await load()}catch(e){setError(errText(e))}}
  async function saveEdit(row:Announcement){setBusy(true);setError('');try{await learningApi.patch(`/learning/announcements/${row.id}/`,{title:editTitle,body:editBody});setEditing(null);await load()}catch(e){setError(errText(e))}finally{setBusy(false)}}
  return <div className="la-workspace la-announcements">
    <header className="la-announcement-heading"><div><p className="ad-hint">STUDENT COMMUNICATIONS</p><h1>Announcements</h1><p>Publish official updates to all learners, a course, or one of your batches.</p></div><div className="la-announcement-stat"><strong>{rows.length}</strong><span>managed posts</span></div></header>
    {error&&<p className="ad-error" role="alert">{error}</p>}{notice&&<p className="la-announcement-success" role="status">{notice}</p>}
    <form className="la-announcement-form" onSubmit={create}>
      <h2>Publish an announcement</h2>
      <label>Title<input className="ad-input" required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Important course update" /></label>
      <label>Message<textarea className="ad-input" required maxLength={12000} rows={6} value={body} onChange={e=>setBody(e.target.value)} placeholder="Write the update for your learners…" /></label>
      <div className="la-announcement-fields"><label>Audience<select className="ad-input" value={audience} onChange={e=>{setAudience(e.target.value);setCourse('');setBatch('')}}><option value="course">Specific course</option><option value="batch">Specific batch</option>{options.can_announce_to_all&&<option value="all">All students</option>}</select></label>
      {audience==='course'&&<label>Course<select className="ad-input" required value={course} onChange={e=>setCourse(e.target.value)}><option value="">Choose a course</option>{options.courses.map(row=><option key={row.slug} value={row.slug}>{row.title}</option>)}</select></label>}
      {audience==='batch'&&<label>Batch<select className="ad-input" required value={batch} onChange={e=>setBatch(e.target.value)}><option value="">Choose a batch</option>{options.batches.map(row=><option key={row.id} value={row.id}>{row.name} · {row.course}</option>)}</select></label>}
      <label>Optional expiry<input className="ad-input" type="datetime-local" value={expires} onChange={e=>setExpires(e.target.value)} /></label></div>
      <label>Attachments <span className="ad-hint">PDF, images, text, JSON, CSV, ZIP or notebook (up to 5)</span><input className="ad-input" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv,.zip,.ipynb" onChange={e=>setFiles(e.target.files)} /></label>
      <label className="la-announcement-check"><input type="checkbox" checked={pinned} onChange={e=>setPinned(e.target.checked)} /> Pin this announcement</label>
      <button className="ad-btn ad-btn-primary" disabled={busy}>{busy?'Publishing…':'Publish announcement'}</button>
    </form>
    <section className="la-announcement-list"><h2>Managed announcements</h2>{loading?<p role="status">Loading announcements…</p>:rows.length?rows.map(row=><article className="la-announcement-item" key={row.id}>
      <div className="la-announcement-copy"><span className={`la-announcement-state${row.published_at?' live':''}`}>{row.published_at?'Published':'Unpublished'}</span>{row.is_pinned&&<span className="la-announcement-state pinned">Pinned</span>}{editing===row.id?<div className="la-announcement-edit"><label>Title<input className="ad-input" value={editTitle} onChange={e=>setEditTitle(e.target.value)} /></label><label>Message<textarea className="ad-input" rows={5} value={editBody} onChange={e=>setEditBody(e.target.value)} /></label><div className="la-announcement-controls"><button type="button" className="ad-btn ad-btn-primary" disabled={busy} onClick={()=>void saveEdit(row)}>Save edits</button><button type="button" className="ad-btn" onClick={()=>setEditing(null)}>Cancel</button></div></div>:<><h3>{row.title}</h3><p>{row.audience==='all'?'All students':row.course?.title||row.batch?.name||row.audience} · {row.published_at?new Date(row.published_at).toLocaleString():'Draft'}</p></>}{row.attachments.map(file=><span className="la-announcement-file" key={file.id}>{file.name}</span>)}</div>
      {editing!==row.id&&<div className="la-announcement-controls"><button type="button" className="ad-btn" onClick={()=>{setEditing(row.id);setEditTitle(row.title);setEditBody(row.body)}}>Edit</button><button type="button" className="ad-btn" onClick={()=>void update(row,{is_pinned:!row.is_pinned})}>{row.is_pinned?'Unpin':'Pin'}</button><button type="button" className="ad-btn" onClick={()=>void update(row,{published:!row.published_at})}>{row.published_at?'Unpublish':'Publish'}</button></div>}
    </article>):<p>No announcements yet. Create the first update above.</p>}</section>
  </div>
}
