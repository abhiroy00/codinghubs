import { api } from '../../frontend/src/lib/api'

export interface VideoLocation { id: number; title: string; duration_seconds: number; position: number }
export interface VideoCourseRef { slug: string; title: string }
export interface VideoModuleRef { id: number; number: number; title: string }
export interface VideoNote {
  id: number; timestamp_seconds: number; content: string; title?: string; content_format?: 'plain' | 'html'; document_version?: number
  is_starred?: boolean; revision_status?: 'none' | 'to_revise' | 'revised'; created_at: string; updated_at: string
  video: VideoLocation; course: VideoCourseRef; module: VideoModuleRef | null
}
export interface VideoBookmark {
  id: number; timestamp_seconds: number; title: string; description: string; created_at: string; updated_at: string
  is_starred?: boolean; revision_status?: 'none' | 'to_revise' | 'revised'; document_version?: number
  video: VideoLocation; course: VideoCourseRef; module: VideoModuleRef | null
}
export interface VideoResource {
  kind: string; title: string; url?: string; body?: string; module: VideoModuleRef | null
  lesson: { slug: string; title: string } | null
}
export interface NoteFilters { course?: string; module?: number; lesson?: number; q?: string; ordering?: 'latest' | 'oldest' }
export interface NotePage { count: number; next: string | null; previous: string | null; results: VideoNote[] }
export interface BookmarkPage { count: number; next: string | null; previous: string | null; results: VideoBookmark[] }

function paramsFor(filters: NoteFilters, page: number) { return { ...filters, page, page_size: 100 } }

export async function fetchAllVideoNotes(filters: NoteFilters = {}) {
  const rows: VideoNote[] = []
  let page = 1
  let count = 0
  do {
    const { data } = await api.get<NotePage>('/learning/video-notes/', { params: paramsFor(filters, page) })
    rows.push(...data.results)
    count = data.count
    page += 1
  } while (rows.length < count && page < 1000)
  return rows
}

export async function fetchAllVideoBookmarks(filters: NoteFilters = {}) {
  const rows: VideoBookmark[] = []
  let page = 1
  let count = 0
  do {
    const { data } = await api.get<BookmarkPage>('/learning/video-bookmarks/', { params: paramsFor(filters, page) })
    rows.push(...data.results)
    count = data.count
    page += 1
  } while (rows.length < count && page < 1000)
  return rows
}

export function videoWorkspaceLink(row: { course: VideoCourseRef; video: VideoLocation; timestamp_seconds: number }) {
  const params = new URLSearchParams({ episode: String(row.video.id), t: String(row.timestamp_seconds) })
  return `/lms/videos/${encodeURIComponent(row.course.slug)}?${params.toString()}`
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
}

export function printNotesPdf(title: string, notes: VideoNote[], target?: Window | null) {
  const page = target ?? window.open('', '_blank')
  if (!page) throw new Error('Allow pop-ups to create the printable notes document.')
  const content = notes.map(note => `<article><h2>${escapeHtml(note.video.title)} · ${escapeHtml(formatVideoTime(note.timestamp_seconds))}</h2><p class="meta">${escapeHtml(note.course.title)}${note.module ? ` · Module ${note.module.number}: ${escapeHtml(note.module.title)}` : ''}</p><p>${escapeHtml(note.content).replace(/\n/g, '<br>')}</p><p class="meta">Updated ${escapeHtml(new Date(note.updated_at).toLocaleString())}</p></article>`).join('')
  page.document.open()
  page.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>:root{font-family:Arial,sans-serif;color:#172033}body{max-width:800px;margin:36px auto;padding:0 24px}h1{color:#153b73;font-size:26px}h2{font-size:17px;margin-bottom:6px}article{padding:18px 0;border-bottom:1px solid #dbe3ef;break-inside:avoid}.meta{color:#53637c;font-size:12px}p{line-height:1.6;white-space:normal}@media print{body{margin:0 auto;padding:0 12mm}article{break-inside:avoid}}</style></head><body><h1>${escapeHtml(title)}</h1><p class="meta">Coding Hub Learning Notebook · ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}</p>${content || '<p>No notes saved.</p>'}</body></html>`)
  page.document.close()
  page.focus()
  window.setTimeout(() => page.print(), 150)
}

export function formatVideoTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds))
  const parts = [Math.floor(safe / 3600), Math.floor(safe / 60) % 60, safe % 60]
  return (parts[0] ? parts : parts.slice(1)).map((value, index) => index ? String(value).padStart(2, '0') : String(value)).join(':')
}
