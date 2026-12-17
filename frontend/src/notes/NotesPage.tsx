import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import pythonThumbnails from './python-thumbnails.json'
import sqlThumbnails from './sql-thumbnails.json'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageFrame, SearchIcon } from '../content-pages/shared'
import { useSeo } from '../seo/useSeo'
import { pageSeo } from '../seo/site'
import { NotFound } from '../pages/NotFound'
import { useLenisRef } from '../lib/lenis-context'
import { NOTE_COUNT, NOTE_SUBJECTS, isPublishedNote, notesMeta, readMinutes, subjectMinutes, subjectSections, type NoteArticle, type NoteSection, type NoteSubject, type NoteTopic } from './catalog'
import { enhanceArticle, notePath, type ArticleHeading } from './article'
import { cachedNoteArticle, loadNoteArticle } from './article-store'
import { NoteArt } from './illustrations'
import { rememberNote, setNoteDone, useNotesProgress } from './progress'
import './notes.css'

const NO_HEADINGS: ArticleHeading[] = []
const pad = (value: number) => String(value).padStart(2, '0')
// Hand-made covers that replace the generated illustration for a note (keyed by subject/topic).
const NOTE_COVERS: Record<string, string> = {
  'python/introduction-to-python': '/notes-images/python/introduction-to-python-cover.webp',
  'python/history-of-python': '/notes-images/python/history-of-python-cover.webp',
  'python/variables-and-data-types': '/notes-images/python/variables-and-data-types-cover.webp',
  'python/indexing-and-slicing': '/notes-images/python/indexing-and-slicing-cover.webp',
  'python/type-casting-and-conversion': '/notes-images/python/type-casting-and-conversion-cover.webp',
  'python/operators-in-python': '/notes-images/python/operators-in-python-cover.webp',
  'python/control-flow-in-python': '/notes-images/python/control-flow-in-python-cover.webp',
  'python/loops-in-python': '/notes-images/python/loops-in-python-cover.webp',
  'python/if-else-in-python': '/notes-images/python/if-else-in-python-cover.webp',
  'python/transfer-statements-in-python': '/notes-images/python/transfer-statements-in-python-cover.webp',
  'python/functions-in-python': '/notes-images/python/functions-in-python-cover.webp',
  'python/data-type-methods-in-python': '/notes-images/python/data-type-methods-in-python-cover.webp',
  'python/comprehensions-lambda-and-higher-order-functions': '/notes-images/python/comprehensions-lambda-and-higher-order-functions-cover.webp',
  'python/list-in-python': '/notes-images/python/list-in-python-cover.webp',
  'python/tuple-in-python': '/notes-images/python/tuple-in-python-cover.webp',
  'python/set-in-python': '/notes-images/python/set-in-python-cover.webp',
  'python/dict-in-python': '/notes-images/python/dict-in-python-cover.webp',
  'python/modules-packages-and-libraries': '/notes-images/python/modules-packages-and-libraries-cover.webp',
  'python/oops-in-python': '/notes-images/python/oops-in-python-cover.webp',
  'python/file-handling-in-python': '/notes-images/python/file-handling-in-python-cover.webp',
  'python/exception-handling-in-python': '/notes-images/python/exception-handling-in-python-cover.webp',
  'python/regex-in-python': '/notes-images/python/regex-in-python-cover.webp',
  'sql/what-is-sql': '/notes-images/sql/what-is-sql-cover.webp',
  'sql/sql-databases': '/notes-images/sql/sql-databases-cover.webp',
  'sql/sql-vs-nosql': '/notes-images/sql/sql-vs-nosql-cover.webp',
  'sql/sql-syntax': '/notes-images/sql/sql-syntax-cover.webp',
  'sql/sql-comments': '/notes-images/sql/sql-comments-cover.webp',
  'sql/sql-commands': '/notes-images/sql/sql-commands-cover.webp',
  'sql/create-table': '/notes-images/sql/create-table-cover.webp',
  'sql/sql-data-types': '/notes-images/sql/sql-data-types-cover.webp',
  'sql/sql-constraints': '/notes-images/sql/sql-constraints-cover.webp',
  'sql/create-database': '/notes-images/sql/create-database-cover.webp',
  'sql/alter-table': '/notes-images/sql/alter-table-cover.webp',
  'sql/drop-table': '/notes-images/sql/drop-table-cover.webp',
  'sql/truncate-table': '/notes-images/sql/truncate-table-cover.webp',
  'sql/insert': '/notes-images/sql/insert-cover.webp',
  'sql/update': '/notes-images/sql/update-cover.webp',
  'sql/delete': '/notes-images/sql/delete-cover.webp',
  'sql/select': '/notes-images/sql/select-cover.webp',
  'sql/select-distinct': '/notes-images/sql/select-distinct-cover.webp',
  'sql/where': '/notes-images/sql/where-cover.webp',
  'sql/sql-operators': '/notes-images/sql/sql-operators-cover.webp',
  'sql/and-or': '/notes-images/sql/and-or-cover.webp',
  'sql/not': '/notes-images/sql/not-cover.webp',
  'sql/in': '/notes-images/sql/in-cover.webp',
  'sql/between': '/notes-images/sql/between-cover.webp',
  'sql/like': '/notes-images/sql/like-cover.webp',
  'sql/is-null': '/notes-images/sql/is-null-cover.webp',
  'sql/order-by': '/notes-images/sql/order-by-cover.webp',
  'sql/limit': '/notes-images/sql/limit-cover.webp',
  'sql/aliases': '/notes-images/sql/aliases-cover.webp',
  'sql/aggregate-functions': '/notes-images/sql/aggregate-functions-cover.webp',
  'sql/group-by': '/notes-images/sql/group-by-cover.webp',
  'sql/having': '/notes-images/sql/having-cover.webp',
  'sql/case': '/notes-images/sql/case-cover.webp',
  'sql/joins': '/notes-images/sql/joins-cover.webp',
  'sql/inner-join': '/notes-images/sql/inner-join-cover.webp',
  'sql/left-join': '/notes-images/sql/left-join-cover.webp',
  'sql/right-join': '/notes-images/sql/right-join-cover.webp',
  'sql/full-outer-join': '/notes-images/sql/full-outer-join-cover.webp',
  'sql/cross-join': '/notes-images/sql/cross-join-cover.webp',
  'sql/self-join': '/notes-images/sql/self-join-cover.webp',
  'sql/inner-join-vs-left-join': '/notes-images/sql/inner-join-vs-left-join-cover.webp',
  'sql/left-join-vs-right-join': '/notes-images/sql/left-join-vs-right-join-cover.webp',
  'sql/multiple-table-joins': '/notes-images/sql/multiple-table-joins-cover.webp',
  'sql/subqueries': '/notes-images/sql/subqueries-cover.webp',
  'sql/window-functions-and-cte': '/notes-images/sql/window-functions-and-cte-cover.webp',
}
const topicHref = (subject: NoteSubject, topic: NoteTopic) => notePath(subject.slug, topic.slug)
const hours = (minutes: number) => minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 60)} hrs`
const percentOf = (done: number, total: number) => total ? Math.round(done / total * 100) : 0
const tone = (section?: NoteSection) => ((section?.number ?? 1) - 1) % 4
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
// Per-viewer layout preferences; storage can be unavailable (private mode), so every access is guarded.
const stored = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const store = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* not remembered */ } }

/* ---------- Icons ---------- */

const icon = (path: ReactNode, size = 16) => <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>
const ArrowIcon = () => icon(<path d="M5 12h14m-6-6 6 6-6 6" />)
const BackIcon = () => icon(<path d="M19 12H5m6 6-6-6 6-6" />)
const ClockIcon = () => icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, 14)
const LinkIcon = () => icon(<path d="M10 14a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1M14 10a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1" />, 14)
const MenuIcon = () => icon(<path d="M4 6h16M4 12h16M4 18h10" />)
const CloseIcon = () => icon(<path d="M6 6l12 12M18 6 6 18" />)
const UpIcon = () => icon(<path d="m6 15 6-6 6 6" />, 14)
const CheckIcon = ({ size = 14 }: { size?: number }) => icon(<path d="m5 12 5 5 9-10" />, size)
const CircleCheckIcon = () => icon(<><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>, 18)
const DocIcon = () => icon(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>, 15)
const BookIcon = () => icon(<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7" />, 20)
const GridIcon = () => icon(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>, 15)
const ListIcon = () => icon(<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, 15)
const PlayIcon = () => <svg className="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>

/* Lucide icon paths (lucide.dev, ISC licence), inlined so the notes add no dependency. */
const lu = (path: ReactNode, size = 16) => <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>
const ArrowLeft = () => lu(<><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></>)
const LuSearch = () => lu(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>)
const Funnel = () => lu(<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z" />)
const ChevronRight = () => lu(<path d="m9 18 6-6-6-6" />, 16)
const FileText = () => lu(<><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></>)
const GripVertical = () => lu(<><circle cx="9" cy="12" r="1" /><circle cx="9" cy="5" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="15" cy="19" r="1" /></>, 14)
const PanelLeftClose = () => lu(<><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" /><path d="m16 15-3-3 3-3" /></>, 16)
const PanelLeftOpen = () => lu(<><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" /><path d="m14 9 3 3-3 3" /></>, 16)
const LuCircleCheck = () => lu(<><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>)
const LuX = ({ size = 16 }: { size?: number }) => lu(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>, size)

/* ---------- Resizable sidebar ---------- */

const SW_DEFAULT = 320
const SW_MIN = 220
const SW_MAX = 520
const SW_KEY = 'ch-notes-sidebar-width'
const SW_STEP = 16
// The article keeps at least ~520px, so the sidebar can never push the page into horizontal scrolling.
const clampWidth = (value: number) => {
  const room = typeof innerWidth === 'number' ? innerWidth - 520 : SW_MAX
  return Math.round(Math.min(Math.max(value, SW_MIN), Math.max(SW_MIN, Math.min(SW_MAX, room))))
}

/** Width, collapsed state and drag handling for the chapter sidebar. Both are remembered in this browser. */
function useSidebar() {
  const shell = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; start: number; now: number } | null>(null)
  const [width, setWidth] = useState(SW_DEFAULT)
  const [collapsed, setCollapsed] = useState(false)
  const [navShown, setNavShown] = useState(true)
  const [dragging, setDragging] = useState(false)

  // Read after mount (before paint) so the prerendered page and the first client render agree.
  useLayoutEffect(() => {
    const saved = Number(stored(SW_KEY))
    if (saved) setWidth(clampWidth(saved))
    if (stored('ch-notes-sidebar') === 'collapsed') { setCollapsed(true); setNavShown(false) }
  }, [])

  // The contents leave the page once the 200ms collapse has finished.
  useEffect(() => {
    if (!collapsed) { setNavShown(true); return }
    const timer = window.setTimeout(() => setNavShown(false), 220)
    return () => window.clearTimeout(timer)
  }, [collapsed])

  useEffect(() => {
    const onResize = () => setWidth(value => clampWidth(value))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const commit = useCallback((value: number) => {
    const next = clampWidth(value)
    setWidth(next)
    store(SW_KEY, String(next))
    shell.current?.style.setProperty('--nt-sw', next + 'px')
  }, [])

  const finish = () => {
    if (!drag.current) return
    const { now } = drag.current
    drag.current = null
    setDragging(false)
    commit(now)
  }

  return {
    shell, width, collapsed, navShown, dragging,
    toggle: () => setCollapsed(value => { store('ch-notes-sidebar', value ? 'open' : 'collapsed'); return !value }),
    resizer: {
      onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, start: width, now: width }
        setDragging(true)
      },
      onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const state = drag.current
        if (!state) return
        state.now = clampWidth(state.start + event.clientX - state.x)
        shell.current?.style.setProperty('--nt-sw', state.now + 'px')
      },
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
      onDoubleClick: () => commit(SW_DEFAULT),
      onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
        const step = event.shiftKey ? SW_STEP * 3 : SW_STEP
        const next = event.key === 'ArrowRight' ? width + step : event.key === 'ArrowLeft' ? width - step
          : event.key === 'Home' ? SW_MIN : event.key === 'End' ? SW_MAX : event.key === 'Enter' ? SW_DEFAULT : 0
        if (!next) return
        event.preventDefault()
        commit(next)
      },
    },
  }
}

type Sidebar = ReturnType<typeof useSidebar>

/** The sticky sidebar column: contents, the drag divider with its grip, and the collapse button on its right edge. */
function SidebarFrame({ sidebar, label, children }: { sidebar: Sidebar; label: string; children: ReactNode }) {
  const { collapsed, width } = sidebar
  return <div className="nt-side-wrap">
    <div className="nt-side-stick">
      <aside className="nt-side" aria-label={label} inert={collapsed}>{children}</aside>
      <div className="nt-resizer" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" aria-controls="nt-sidebar-width"
        aria-valuemin={SW_MIN} aria-valuemax={SW_MAX} aria-valuenow={width} tabIndex={collapsed ? -1 : 0} {...sidebar.resizer}><span className="nt-grip"><GripVertical /></span></div>
      <button type="button" className="nt-side-toggle" aria-expanded={!collapsed} aria-label={collapsed ? 'Show chapters' : 'Hide chapters'} title={collapsed ? 'Show chapters' : 'Hide chapters'} onClick={sidebar.toggle}>
        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      </button>
    </div>
  </div>
}

/* ---------- Search ---------- */

const tokensOf = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean)
const topicMatches = (tokens: string[], topic: NoteTopic) => {
  const haystack = `${topic.title} ${topic.description}`.toLowerCase()
  return tokens.every(token => haystack.includes(token))
}

type SearchEntry = { subject: NoteSubject; topic: NoteTopic; number: number }

function rankEntries(entries: SearchEntry[], query: string) {
  const tokens = tokensOf(query)
  if (!tokens.length) return []
  const phrase = tokens.join(' ')
  return entries
    .filter(entry => topicMatches(tokens, entry.topic))
    .map(entry => {
      const title = entry.topic.title.toLowerCase()
      const score = title.startsWith(phrase) ? 0 : new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(title) ? 1 : title.includes(phrase) ? 2 : 3
      return { entry, score }
    })
    .sort((a, b) => a.score - b.score || a.entry.topic.title.length - b.entry.topic.title.length)
    .slice(0, 8)
    .map(item => item.entry)
}

/** Instant search across every note, with a keyboard-navigable suggestion list (ARIA combobox). */
function TopicSearch({ entries, label, placeholder }: { entries: SearchEntry[]; label: string; placeholder: string }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const id = useId()
  const results = useMemo(() => rankEntries(entries, query), [entries, query])
  const expanded = open && query.trim().length > 0

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || target.closest('input, textarea, select, [contenteditable="true"]')) return
      event.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  function go(entry: SearchEntry) {
    setOpen(false)
    navigate(topicHref(entry.subject, entry.topic))
  }

  return <form className="nt-search-box" role="search" aria-label={label} onSubmit={event => {
    event.preventDefault()
    if (results[active]) go(results[active])
  }}>
    <label className="nt-search">
      <SearchIcon />
      <span className="sr-only">{label}</span>
      <input ref={input} type="search" value={query} placeholder={placeholder} autoComplete="off" spellCheck={false}
        role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={`${id}-results`}
        aria-activedescendant={expanded && results[active] ? `${id}-option-${active}` : undefined}
        onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setOpen(true)
            if (results.length) setActive(value => (value + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
          } else if (event.key === 'Escape') {
            if (expanded) { event.preventDefault(); setOpen(false) } else if (query) { event.preventDefault(); setQuery('') }
          }
        }} />
      {query ? <button className="nt-clear" type="button" aria-label="Clear search" onMouseDown={event => event.preventDefault()} onClick={() => { setQuery(''); input.current?.focus() }}><CloseIcon /></button>
        : <kbd aria-hidden="true">/</kbd>}
    </label>
    <div className="nt-suggest" hidden={!expanded}>
      <ul id={`${id}-results`} role="listbox" aria-label="Matching topics">
        {results.map((entry, index) => <li key={`${entry.subject.slug}/${entry.topic.slug}`} id={`${id}-option-${index}`} role="option" aria-selected={index === active}
          onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => go(entry)}>
          <span className="nt-suggest-num" aria-hidden="true">{pad(entry.number)}</span>
          <span className="nt-suggest-text"><strong>{entry.topic.title}</strong><small>{entry.subject.title} notes</small></span>
          <span className="nt-suggest-time">{readMinutes(entry.topic.wordCount)} min</span>
        </li>)}
      </ul>
      {results.length === 0 && <p className="nt-suggest-empty">No topics match “{query.trim()}”. Try a shorter keyword.</p>}
    </div>
    <span className="sr-only" role="status">{expanded ? `${results.length} matching topics` : ''}</span>
  </form>
}

/* ---------- Shared pieces ---------- */

const Bar = ({ value, label }: { value: number; label?: string }) =>
  <span className="nt-bar" role={label ? 'progressbar' : undefined} aria-label={label} aria-valuenow={label ? value : undefined} aria-valuemin={label ? 0 : undefined} aria-valuemax={label ? 100 : undefined}><i style={{ width: `${value}%` }} /></span>

type TopicFilter = 'all' | 'done' | 'todo'
const FILTERS: { value: TopicFilter; label: string }[] = [{ value: 'all', label: 'All Topics' }, { value: 'done', label: 'Completed Topics' }, { value: 'todo', label: 'Incomplete Topics' }]

/** Height animation for a chapter's topic list; the list stays mounted for the 200ms close so it can collapse smoothly. */
function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) {
      setMounted(true)
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(frame)
    }
    setShown(false)
    const timer = window.setTimeout(() => setMounted(false), 220)
    return () => window.clearTimeout(timer)
  }, [open])
  if (!mounted && !open) return null
  return <div className={`nt-nav-collapse${shown ? ' is-open' : ''}`}>{children}</div>
}

/** The notebook's chapters as an accordion, with this browser's progress, a topic search and a completion filter. */
function SubjectNav({ subject, sections, current, onNavigate }: { subject: NoteSubject; sections: NoteSection[]; current?: NoteTopic; onNavigate?: () => void }) {
  const { done } = useNotesProgress(subject.slug)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<TopicFilter>('all')
  const [menu, setMenu] = useState(false)
  const [toggled, setToggled] = useState<Map<number, boolean>>(() => new Map())
  const list = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const tokens = tokensOf(query)
  const narrowed = tokens.length > 0 || filter !== 'all'
  const currentSection = current ? sections.find(section => section.topics.some(item => item.topic === current))?.number : sections[0]?.number
  const percent = percentOf(done.size, subject.topics.length)
  const keep = ({ topic }: { topic: NoteTopic }) => topicMatches(tokens, topic) && (filter === 'all' || (filter === 'done') === done.has(topic.slug))
  const groups = sections.map(section => ({ section, topics: narrowed ? section.topics.filter(keep) : section.topics })).filter(group => !narrowed || group.topics.length)
  const matching = groups.reduce((total, group) => total + group.topics.length, 0)
  // Searching or filtering opens every chapter that has a match; otherwise the reader's choice, then the current chapter.
  const isOpen = (section: NoteSection) => narrowed || (toggled.get(section.number) ?? section.number === currentSection)

  // Opening a note reopens its chapter and brings its row into view inside the sidebar's own scroll area.
  useEffect(() => {
    if (currentSection !== undefined) setToggled(map => map.has(currentSection) ? new Map([...map].filter(([key]) => key !== currentSection)) : map)
  }, [current?.slug, currentSection])
  useEffect(() => {
    const box = list.current
    const active = box?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!box || !active) return
    const frame = requestAnimationFrame(() => {
      const top = active.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
      box.scrollTop = Math.max(0, top - box.clientHeight / 2 + active.offsetHeight / 2)
    })
    return () => cancelAnimationFrame(frame)
  }, [current?.slug, narrowed])

  useEffect(() => {
    if (!menu) return
    const close = (event: Event) => { if (!tools.current?.contains(event.target as Node)) setMenu(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [menu])

  const topicLink = ({ topic, number }: { topic: NoteTopic; number: number }) => <li key={topic.slug}>
    <Link to={topicHref(subject, topic)} aria-current={current?.slug === topic.slug ? 'page' : undefined} className={done.has(topic.slug) ? 'is-done' : undefined} onClick={onNavigate} title={`Note ${number}`}>
      {done.has(topic.slug) ? <span className="nt-nav-check" role="img" aria-label="Completed"><LuCircleCheck /></span> : <FileText />}<span>{topic.title}</span>
    </Link>
  </li>
  const reset = () => { setQuery(''); setFilter('all') }

  return <div className="nt-nav">
    <div className="nt-nav-head">
      <Link className="nt-nav-back" to="/notes/" onClick={onNavigate}><ArrowLeft /> Back to All Notes</Link>
      <Link className="nt-nav-title" to={`/notes/${subject.slug}/`} onClick={onNavigate}>{subject.title} Notes</Link>
      <div className="nt-nav-progress"><span><b>{percent}%</b> complete</span><span>{done.size}/{subject.topics.length} completed</span></div>
    </div>
    <Bar value={percent} />
    <div className="nt-nav-tools" ref={tools}>
      <label className="nt-nav-search"><LuSearch /><span className="sr-only">Search topics</span>
        <input ref={search} type="search" value={query} placeholder="Search topics..." autoComplete="off" spellCheck={false} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); event.stopPropagation(); setQuery('') } }} />
        {query && <button type="button" className="nt-nav-clear" aria-label="Clear search" onClick={() => { setQuery(''); search.current?.focus() }}><LuX size={14} /></button>}
      </label>
      <button type="button" className={`nt-nav-filter${filter !== 'all' ? ' is-on' : ''}`} aria-label="Filter topics" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(value => !value)}
        onKeyDown={event => { if (event.key === 'Escape' && menu) { event.preventDefault(); event.stopPropagation(); setMenu(false) } }}><Funnel /></button>
      {menu && <div className="nt-nav-menu" role="menu" aria-label="Filter topics" onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setMenu(false) } }}>
        {FILTERS.map(option => <button key={option.value} type="button" role="menuitemradio" aria-checked={filter === option.value} onClick={() => { setFilter(option.value); setMenu(false) }}>
          {option.label}{filter === option.value && <CheckIcon size={14} />}
        </button>)}
      </div>}
    </div>
    <div className="nt-nav-list" ref={list} data-lenis-prevent>
      <nav aria-label={`${subject.title} chapters`}>
        {narrowed && <p className="nt-nav-count" role="status">{matching} of {subject.topics.length} topics</p>}
        {narrowed && matching === 0 && <div className="nt-nav-empty"><p>No topics found.</p><button type="button" onClick={reset}>{tokens.length ? 'Clear search' : 'Show all topics'}</button></div>}
        <ol className="nt-nav-sections">
          {groups.map(({ section, topics }) => {
            const open = isOpen(section)
            const finished = section.topics.filter(item => done.has(item.topic.slug)).length
            return <li key={section.number}>
              <button type="button" className="nt-nav-section" aria-expanded={open} onClick={() => { if (!narrowed) setToggled(map => new Map(map).set(section.number, !open)) }}>
                <ChevronRight /><span className="nt-nav-num">{pad(section.number)}.</span><span className="nt-nav-name">{section.title}</span><span className="nt-nav-done">{finished}/{section.topics.length}</span>
              </button>
              <Collapse open={open}><ol className="nt-nav-topics">{topics.map(topicLink)}</ol></Collapse>
            </li>
          })}
        </ol>
      </nav>
    </div>
  </div>
}

/* ---------- Library ---------- */

function LibraryView() {
  const { hash } = useLocation()
  const [query, setQuery] = useState('')
  const entries = useMemo(() => NOTE_SUBJECTS.flatMap(subject => subject.topics.map((topic, index) => ({ subject, topic, number: index + 1 }))), [])
  const totalMinutes = useMemo(() => NOTE_SUBJECTS.reduce((total, subject) => total + subjectMinutes(subject), 0), [])
  const visible = NOTE_SUBJECTS.filter(item => `${item.title} ${item.description} ${item.topics.map(topic => topic.title).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))
  useSeo(useMemo(() => pageSeo(notesMeta()), []))

  useEffect(() => {
    if (!hash.startsWith('#subject-')) return
    const card = document.getElementById(hash.slice(1))
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'center' })
  }, [hash])

  return <div className="nt-library">
    <header className="nt-library-head">
      <p className="nt-eyebrow">The Coding Hub notebook</p>
      <h1 id="nt-title">Free Programming & AI Notes Library</h1>
      <p className="nt-lead">Learn Python, SQL, machine learning, deep learning and generative AI through practical explanations, structured examples and hands-on code.</p>
      <TopicSearch entries={entries} label="Search all notes" placeholder={`Search ${NOTE_COUNT.toLocaleString('en-IN')} notes…`} />
      <ul className="nt-facts" aria-label="At a glance">
        <li>{NOTE_SUBJECTS.length} notebooks</li><li>{NOTE_COUNT.toLocaleString('en-IN')} learning notes</li><li>{hours(totalMinutes)} of reading</li><li>Always free</li>
      </ul>
    </header>
    <section className="nt-library-grid" id="notebooks" aria-labelledby="nt-library-title">
      <div className="nt-section-head">
        <h2 id="nt-library-title">Pick a subject. Open a notebook.</h2>
        <label className="nt-filter"><SearchIcon /><span className="sr-only">Search notebooks</span>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Python, SQL, neural networks…"
            onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery('') } }} />
        </label>
      </div>
      <div className="nt-subjects">
        {visible.map(item => <SubjectCard key={item.slug} subject={item} index={NOTE_SUBJECTS.indexOf(item)} />)}
      </div>
      {visible.length === 0 && <div className="nt-empty" role="status"><h3>No notebooks found.</h3><p>Try a subject or topic like Python, SQL or AI.</p><button className="nt-btn nt-btn--ghost" type="button" onClick={() => setQuery('')}>Show all notebooks</button></div>}
    </section>
  </div>
}

function SubjectCard({ subject, index }: { subject: NoteSubject; index: number }) {
  const { done } = useNotesProgress(subject.slug)
  const chapters = subjectSections(subject).length
  const percent = percentOf(done.size, subject.topics.length)
  return <Link className={`nt-card nt-subject nt-tone-${index % 4}`} id={`subject-${subject.slug}`} to={`/notes/${subject.slug}/`}>
    <span className="nt-subject-cover">
      <img src={`/notes-covers/${subject.slug}.webp`} width="548" height="306" alt="" loading={index < 3 ? 'eager' : 'lazy'} />
      <span className="nt-card-num">{pad(index + 1)}</span>
    </span>
    <span className="nt-card-body">
      <h3>{subject.title}</h3>
      <p>{subject.description}</p>
      <span className="nt-card-meta">{subject.topics.length} notes{chapters > 1 ? ` · ${chapters} chapters` : ''} · {hours(subjectMinutes(subject))}</span>
      {done.size > 0 && <span className="nt-card-progress"><Bar value={percent} />{percent}%</span>}
    </span>
  </Link>
}

/* ---------- Course roadmap ---------- */

/**
 * A card's cover drawn once it nears the viewport. Big notebooks have hundreds of covers, so the first chapter draws
 * at once and the rest wait; the slot keeps its size either way, so nothing shifts.
 */
/** Python and SQL topics have their own thumbnails (public/notes-images/<subject>/thumbnails/<slug>.svg), as slug → alt text; other notes keep the generated art. */
const THUMBNAILS: Record<string, Record<string, string> | undefined> = { python: pythonThumbnails, sql: sqlThumbnails }

function LazyArt({ title, seed, tone: shade, eager }: { title: string; seed: string; tone: number; eager: boolean }) {
  const slot = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(eager)
  useEffect(() => {
    const element = slot.current
    if (shown || !element) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setShown(true); observer.disconnect() }
    }, { rootMargin: '600px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [shown])
  return <span className="nt-art-slot" ref={slot}>{shown && <NoteArt title={title} seed={seed} tone={shade} />}</span>
}

function TopicCard({ subject, topic, position, finished, resume, section }: { subject: NoteSubject; topic: NoteTopic; position: number; finished: boolean; resume: boolean; section: NoteSection }) {
  return <Link className={`nt-card nt-topic${finished ? ' is-done' : ''}${resume ? ' is-resume' : ''}`} to={topicHref(subject, topic)}>
    <span className={`nt-card-art${THUMBNAILS[subject.slug]?.[topic.slug] ? ' nt-card-art--thumb' : ''}`}>
      <span className="nt-card-num">{pad(position)}</span>
      {finished && <span className="nt-card-flag"><CheckIcon size={12} /> Done</span>}
      {THUMBNAILS[subject.slug]?.[topic.slug]
        ? <img className="nt-card-thumb" src={`/notes-images/${subject.slug}/thumbnails/${topic.slug}.svg`} alt={THUMBNAILS[subject.slug]?.[topic.slug]} width={1200} height={640} loading={section.number === 1 ? 'eager' : 'lazy'} decoding="async" />
        : <LazyArt title={topic.title} seed={topic.slug} tone={tone(section)} eager={section.number === 1} />}
    </span>
    <span className="nt-card-body">
      <h3>{topic.title}</h3>
      <span className="nt-card-meta"><ClockIcon />{readMinutes(topic.wordCount)} min read{resume && <span className="nt-badge">Continue</span>}</span>
    </span>
  </Link>
}

function Roadmap({ subject }: { subject: NoteSubject }) {
  const sections = useMemo(() => subjectSections(subject), [subject])
  const { done, last } = useNotesProgress(subject.slug)
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'grid' | 'list'>(() => stored('ch-notes-view') === 'list' ? 'list' : 'grid')
  const [chapter, setChapter] = useState(0)
  useSeo(useMemo(() => pageSeo(notesMeta(subject)), [subject]))

  const lastTopic = subject.topics.find(topic => topic.slug === last)
  const resume = lastTopic ?? subject.topics.find(topic => !done.has(topic.slug)) ?? subject.topics[0]
  const percent = percentOf(done.size, subject.topics.length)
  const tokens = tokensOf(query)
  const shown = sections
    .filter(section => !chapter || section.number === chapter)
    .map(section => ({ section, topics: section.topics.filter(item => topicMatches(tokens, item.topic)) }))
    .filter(group => group.topics.length)
  const matching = shown.reduce((total, group) => total + group.topics.length, 0)
  const choose = (next: 'grid' | 'list') => { setView(next); store('ch-notes-view', next) }

  const sidebar = useSidebar()
  return <div ref={sidebar.shell} className={`nt-shell${sidebar.collapsed ? ' is-collapsed' : ''}${sidebar.dragging ? ' is-dragging' : ''}`} style={{ '--nt-sw': `${sidebar.width}px` } as CSSProperties}>
    <SidebarFrame sidebar={sidebar} label="Chapters">{sidebar.navShown && <SubjectNav subject={subject} sections={sections} />}</SidebarFrame>
    <div className="nt-shell-main"><div className="nt-roadmap">
      <header className="nt-roadmap-head">
        <nav className="nt-crumbs" aria-label="Breadcrumb"><ol><li><Link to="/notes/">Notes</Link></li><li><span aria-current="page">{subject.title}</span></li></ol></nav>
        <p className="nt-eyebrow">Course roadmap</p>
        <h1 id="nt-title">{subject.title} Notes</h1>
        <p className="nt-lead">{subject.description}. {subject.topics.length} free notes{sections.length > 1 ? ` in ${sections.length} chapters` : ''} · {hours(subjectMinutes(subject))} of reading.</p>
      </header>

      <div className="nt-panel">
        <div className="nt-resume-row">
          <Link className="nt-resume" to={topicHref(subject, resume)}>
            <span className="nt-resume-play"><PlayIcon /></span>
            <span className="nt-resume-text"><small>{lastTopic ? 'Continue where you left off' : 'Start with'}</small><strong>{resume.title}</strong></span>
            <ArrowIcon />
          </Link>
          <div className="nt-overall">
            <p><b>{percent}%</b> complete <span>{done.size} of {subject.topics.length} notes done</span></p>
            <Bar value={percent} label={`${subject.title} notes completed`} />
          </div>
        </div>

        <div className="nt-toolbar">
          <label className="nt-filter nt-filter--wide"><SearchIcon /><span className="sr-only">Search topics</span>
            <input type="search" value={query} placeholder="Search chapters and topics…" onChange={event => setQuery(event.target.value)}
              onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery('') } }} />
          </label>
          <div className="nt-toggle" role="group" aria-label="Layout">
            <button type="button" aria-pressed={view === 'list'} onClick={() => choose('list')}><ListIcon /> List</button>
            <button type="button" aria-pressed={view === 'grid'} onClick={() => choose('grid')}><GridIcon /> Grid</button>
          </div>
        </div>
        <div className="nt-toolbar nt-toolbar--meta">
          {sections.length > 1 && <label className="nt-select"><span className="sr-only">Chapter</span>
            <select value={chapter} onChange={event => setChapter(Number(event.target.value))}>
              <option value={0}>All chapters</option>
              {sections.map(section => <option key={section.number} value={section.number}>{pad(section.number)}. {section.title}</option>)}
            </select>
          </label>}
          <p className="nt-count" role="status">{tokens.length || chapter ? `${matching} of ${subject.topics.length} topics` : `${subject.topics.length} topics`}</p>
        </div>

        {shown.map(({ section, topics }) => {
          const finished = section.topics.filter(item => done.has(item.topic.slug)).length
          return <section key={section.number} className={`nt-chapter nt-tone-${tone(section)}`} aria-labelledby={`chapter-${section.number}`}>
            <div className="nt-chapter-head">
              <span className="nt-chapter-icon" aria-hidden="true"><BookIcon /></span>
              <h2 id={`chapter-${section.number}`}>{sections.length > 1 && <span className="nt-chapter-num">{pad(section.number)}</span>}{section.title}</h2>
              <span className="nt-chapter-progress"><Bar value={percentOf(finished, section.topics.length)} /><span>{finished}/{section.topics.length}</span></span>
            </div>
            {view === 'grid'
              ? <ol className="nt-cards">{topics.map(item => <li key={item.topic.slug}><TopicCard subject={subject} topic={item.topic} section={section}
                position={section.topics.indexOf(item) + 1} finished={done.has(item.topic.slug)} resume={item.topic === lastTopic} /></li>)}</ol>
              : <ol className="nt-rows">{topics.map(item => <li key={item.topic.slug}>
                <Link className={`nt-row${done.has(item.topic.slug) ? ' is-done' : ''}`} to={topicHref(subject, item.topic)}>
                  <span className="nt-row-num">{pad(section.topics.indexOf(item) + 1)}</span>
                  <span className="nt-row-title">{item.topic.title}{item.topic === lastTopic && <span className="nt-badge">Continue</span>}</span>
                  <span className="nt-row-time">{readMinutes(item.topic.wordCount)} min</span>
                  <span className="nt-row-state" aria-label={done.has(item.topic.slug) ? 'Completed' : undefined}>{done.has(item.topic.slug) ? <CheckIcon /> : <ArrowIcon />}</span>
                </Link>
              </li>)}</ol>}
          </section>
        })}
        {shown.length === 0 && <div className="nt-empty" role="status"><h3>No topics match “{query.trim()}”.</h3><p>Try a different keyword or show every chapter.</p>
          <button className="nt-btn nt-btn--ghost" type="button" onClick={() => { setQuery(''); setChapter(0) }}>Clear search</button></div>}
      </div>
    </div></div>
  </div>
}

/* ---------- Reader ---------- */

function useArticle(subject: string, topic: string) {
  const key = `${subject}/${topic}`
  const [state, setState] = useState<{ key: string; article?: NoteArticle; failed?: boolean }>({ key: '' })
  const [attempt, setAttempt] = useState(0)
  // Prerendered and directly visited notes are already in the store, so they render without a loading state.
  const cached = cachedNoteArticle(subject, topic)

  useEffect(() => {
    if (cachedNoteArticle(subject, topic)) return
    let live = true
    loadNoteArticle(subject, topic).then(
      article => { if (live) setState({ key, article }) },
      () => { if (live) setState({ key, failed: true }) },
    )
    return () => { live = false }
  }, [key, subject, topic, attempt])

  const current = state.key === key ? state : { key }
  return { article: cached ?? current.article, failed: !cached && Boolean(current.failed), retry: () => { setState({ key: '' }); setAttempt(value => value + 1) } }
}

function useScrollTo() {
  const lenis = useLenisRef()
  return (target: HTMLElement | 0) => {
    const immediate = reducedMotion()
    // Lenis may still hold the page height from before the note loaded; refresh it first.
    // An absolute position is used because Lenis measured element targets short of the heading here.
    // Headings keep clear of the sticky site header (its height plus breathing room).
    if (lenis.current) {
      lenis.current.resize()
      lenis.current.scrollTo(target === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY - 92, { immediate })
    }
    else if (target === 0) window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' })
    else target.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth', block: 'start' })
  }
}

function PageToc({ headings, active, onJump }: { headings: ArticleHeading[]; active: string; onJump: (id: string) => void }) {
  return <ol className="nt-toc-list">
    {headings.map(heading => <li key={heading.id} className={heading.level === 3 ? 'is-sub' : undefined}>
      <a href={`#${heading.id}`} aria-current={active === heading.id ? 'location' : undefined} onClick={event => { event.preventDefault(); onJump(heading.id) }}>{heading.text}</a>
    </li>)}
  </ol>
}

/** The note's own sections drawn as a numbered flow, which doubles as in-page navigation. */
// Colour of step `index` of `total` along the roadmap: yellow, through orange, red and purple, to blue.
const mapColor = (index: number, total: number) => `hsl(${Math.round(48 - (total > 1 ? index / (total - 1) : 0) * 188 + 360) % 360} 92% 50%)`

function NoteMap({ headings, onJump }: { headings: ArticleHeading[]; onJump: (id: string) => void }) {
  const steps = headings.filter(heading => heading.level === 2)
  const nav = useRef<HTMLElement>(null)
  const [cols, setCols] = useState(4)
  useLayoutEffect(() => {
    const element = nav.current
    if (!element) return
    const measure = () => setCols(Math.max(1, Math.min(4, Math.floor((element.clientWidth - 72) / 150))))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [steps.length])
  if (steps.length < 2) return null
  const total = steps.length
  const jumpTo = (id: string) => (event: { preventDefault: () => void }) => { event.preventDefault(); onJump(id) }
  const item = (heading: ArticleHeading, index: number, column?: number) => <li key={heading.id} style={{ '--c': mapColor(index, total), ...(column ? { gridColumn: column, gridRow: 1 } : null) } as CSSProperties}>
    <a href={`#${heading.id}`} onClick={jumpTo(heading.id)}><span className="nt-map-card">{heading.text}</span><i className="nt-map-stem" aria-hidden="true" /><b className="nt-map-node">{index + 1}</b></a>
  </li>
  const rows: ArticleHeading[][] = []
  if (cols > 1) for (let start = 0; start < total; start += cols) rows.push(steps.slice(start, start + cols))
  return <nav ref={nav} className={`nt-map${cols > 1 ? ' nt-map--road' : ''}`} aria-label="What this note covers">
    <p className="nt-map-title">In this note · {total} sections</p>
    {cols > 1
      ? <ol className="nt-road" style={{ '--cols': cols } as CSSProperties}>{rows.map((row, r) => {
          const reversed = r % 2 === 1
          const first = r * cols
          return <li key={r} className={`nt-road-row${reversed ? ' is-rtl' : ''}${r === rows.length - 1 ? ' is-last' : ''}`} style={{ '--from': mapColor(first, total), '--to': mapColor(Math.min(first + cols, total - 1), total), '--fill': row.length / cols } as CSSProperties}>
            <ol>{row.map((heading, k) => item(heading, first + k, reversed ? cols - k : k + 1))}</ol>
          </li>
        })}</ol>
      : <ol className="nt-road-list">{steps.map((heading, index) => item(heading, index))}</ol>}
  </nav>
}

function Reader({ subject, topic }: { subject: NoteSubject; topic: NoteTopic }) {
  const sections = useMemo(() => subjectSections(subject), [subject])
  const section = sections.find(item => item.topics.some(entry => entry.topic === topic))
  const index = subject.topics.indexOf(topic)
  const { article, failed, retry } = useArticle(subject.slug, topic.slug)
  const enhanced = useMemo(() => article ? enhanceArticle(article.html, subject.slug, isPublishedNote) : null, [article, subject.slug])
  useSeo(useMemo(() => pageSeo(notesMeta(subject, topic, article?.html)), [subject, topic, article]))
  const headings = enhanced?.headings ?? NO_HEADINGS
  const minutes = readMinutes(article?.wordCount ?? topic.wordCount)
  const { done } = useNotesProgress(subject.slug)
  const finished = done.has(topic.slug)
  const [active, setActive] = useState('')
  const [left, setLeft] = useState(minutes)
  const [message, setMessage] = useState({ topic: '', text: '' })
  const status = message.topic === topic.slug ? message.text : ''
  const setStatus = (text: string) => setMessage({ topic: topic.slug, text })
  const sidebar = useSidebar()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const scrollTo = useScrollTo()
  const previous = index > 0 ? subject.topics[index - 1] : undefined
  const next = index < subject.topics.length - 1 ? subject.topics[index + 1] : undefined
  // Other notes in this chapter (previous and next are linked below already), nearest first.
  const related = (section?.topics ?? [])
    .map(item => item.topic)
    .filter(item => item !== topic && item !== previous && item !== next)
    .sort((a, b) => Math.abs(subject.topics.indexOf(a) - index) - Math.abs(subject.topics.indexOf(b) - index))
    .slice(0, 6)

  useEffect(() => { rememberNote(subject.slug, topic.slug) }, [subject.slug, topic.slug])

  // Moving to another note inside the app puts screen-reader focus on its title; a direct visit keeps the default.
  const shownTopic = useRef(topic.slug)
  useEffect(() => {
    if (shownTopic.current === topic.slug) return
    shownTopic.current = topic.slug
    title.current?.focus({ preventScroll: true })
  }, [topic.slug])

  // The drawer's topic list renders only while it is open, so each prerendered note carries the list once.
  useEffect(() => { if (drawerOpen && !drawer.current?.open) drawer.current?.showModal() }, [drawerOpen])

  useEffect(() => {
    if (!enhanced) return
    const id = decodeURIComponent(window.location.hash.slice(1))
    const target = id ? document.getElementById(id) : null
    if (target) requestAnimationFrame(() => target.scrollIntoView())
  }, [enhanced])

  // The section being read, and the reading time left from the scroll position through the note's body.
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let current = headings[0]?.id ?? ''
      for (const heading of headings) {
        const element = document.getElementById(heading.id)
        if (element && element.getBoundingClientRect().top <= 140) current = heading.id
        else break
      }
      setActive(current)
      const box = body.current?.getBoundingClientRect()
      if (box && box.height > 0) {
        const read = Math.min(1, Math.max(0, (innerHeight * 0.4 - box.top) / box.height))
        setLeft(Math.max(0, Math.ceil(minutes * (1 - read))))
      }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [headings, minutes, enhanced])

  function jump(id: string) {
    const target = document.getElementById(id)
    if (!target) return
    scrollTo(target)
    window.history.replaceState(window.history.state, '', `#${id}`)
    setActive(id)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + notePath(subject.slug, topic.slug))
      setStatus('Link copied')
    } catch { setStatus('Copy this page’s address to share the note.') }
  }

  function toggleDone() {
    setNoteDone(subject.slug, topic.slug, !finished)
    setStatus(finished ? 'Marked as not complete' : 'Marked complete')
  }

  function onBodyClick(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    const copy = target.closest<HTMLButtonElement>('[data-copy-code]')
    if (copy) {
      const pre = copy.closest('.nt-code')?.querySelector('pre')
      const notebookCells = copy.closest('.nt-code.nb')?.querySelectorAll('.nb-in pre')
      const text = notebookCells?.length ? Array.from(notebookCells, cell => cell.textContent ?? '').join('\n\n') : pre?.textContent ?? ''
      const flash = (label: string) => {
        copy.textContent = label
        copy.classList.add('is-done')
        window.setTimeout(() => { copy.textContent = 'Copy'; copy.classList.remove('is-done') }, 1800)
      }
      navigator.clipboard.writeText(text).then(() => { flash('Copied'); setStatus('Code copied to clipboard') }, () => {
        if (pre) window.getSelection()?.selectAllChildren(pre)
        flash('Press Ctrl+C')
      })
      return
    }
    // Note links to other notes stay inside the app instead of reloading the page.
    const link = target.closest<HTMLAnchorElement>('a[href]')
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return
    const url = new URL(link.href, window.location.href)
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/notes/')) return
    event.preventDefault()
    navigate(url.pathname + url.search + url.hash)
  }

  const closeDrawer = () => drawer.current?.close()

  const customCover = NOTE_COVERS[`${subject.slug}/${topic.slug}`]
  return <div ref={sidebar.shell} className={`nt-shell nt-doc${sidebar.collapsed ? ' is-collapsed' : ''}${sidebar.dragging ? ' is-dragging' : ''}`} style={{ '--nt-sw': `${sidebar.width}px` } as CSSProperties}>
    <SidebarFrame sidebar={sidebar} label="Notebook navigation">{sidebar.navShown && <SubjectNav subject={subject} sections={sections} current={topic} />}</SidebarFrame>

    <dialog className="nt-drawer" ref={drawer} aria-label={`${subject.title} topics`} onClose={() => setDrawerOpen(false)} onClick={event => { if (event.target === event.currentTarget) closeDrawer() }}>
      {drawerOpen && <div className="nt-drawer-in">
        <div className="nt-drawer-head"><strong>Chapters</strong><button type="button" className="nt-icon-btn" aria-label="Close topics" onClick={closeDrawer}><LuX size={18} /></button></div>
        <SubjectNav subject={subject} sections={sections} current={topic} onNavigate={closeDrawer} />
      </div>}
    </dialog>

    <div className="nt-shell-main"><div className="nt-doc-wrap">
    <article className="nt-doc-main" aria-labelledby="nt-title">
      <div className="nt-doc-bar">
        <button type="button" className="nt-btn nt-btn--ghost nt-btn--sm" aria-haspopup="dialog" onClick={() => setDrawerOpen(true)}><MenuIcon /> Topics</button>
        <span>Note {index + 1} of {subject.topics.length}</span>
      </div>
      <nav className="nt-crumbs" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/notes/">Notes</Link></li>
          <li><Link to={`/notes/${subject.slug}/`}>{subject.title}</Link></li>
          <li><span aria-current="page">{topic.title}</span></li>
        </ol>
      </nav>

      {customCover && <figure className="nt-cover nt-cover--image"><img src={customCover} width="3344" height="1882" alt={`${topic.title}: cover`} fetchPriority="high" decoding="async" /></figure>}

      <header className="nt-doc-head">
        <p className="nt-eyebrow">{section && sections.length > 1 ? `Chapter ${pad(section.number)} · ${section.title}` : `${subject.title} notes`}</p>
        <h1 id="nt-title" ref={title} tabIndex={-1}>{topic.title}</h1>
        {topic.description && <p className="nt-doc-lead">{topic.description}</p>}
        <div className="nt-doc-meta">
          <span><ClockIcon /> {minutes} min read</span>
          <span>Note {index + 1} of {subject.topics.length}</span>
          {finished && <span className="nt-done-tag"><CheckIcon /> Completed</span>}
          <button type="button" onClick={copyLink}><LinkIcon /> Copy link</button>
        </div>
        <span className="nt-status" role="status">{status}</span>
      </header>

      {!customCover && <div className={`nt-cover nt-tone-${tone(section)}`}><NoteArt title={topic.title} seed={topic.slug} tone={tone(section)} /></div>}
      <NoteMap headings={headings} onJump={jump} />

      {failed ? <div className="nt-empty" role="alert">
        <h3>This note couldn’t be loaded.</h3>
        <p>Check your connection and try again. Your place in the notebook is saved.</p>
        <button className="nt-btn" type="button" onClick={retry}>Try again</button>
      </div> : enhanced ? <div className="nt-article-body" ref={body} onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: enhanced.html }} />
        : <div className="nt-loading" role="status"><span>Opening your note…</span><i /><i /><i /><i /></div>}

      {related.length > 0 && <section className="nt-related" aria-labelledby="nt-related-title">
        <h2 id="nt-related-title">Related {section && sections.length > 1 ? section.title : subject.title} notes</h2>
        <ul>{related.map(item => <li key={item.slug}><Link to={topicHref(subject, item)}><DocIcon /><span>{item.title}</span><small>{readMinutes(item.wordCount)} min</small></Link></li>)}</ul>
      </section>}

      <nav className="nt-pager" aria-label="Adjacent notes">
        {previous ? <Link className="nt-pager-link" to={topicHref(subject, previous)}><small><BackIcon /> Previous</small><span>{previous.title}</span></Link> : <span />}
        {next && <Link className="nt-pager-link nt-pager-link--next" to={topicHref(subject, next)}><small>Next <ArrowIcon /></small><span>{next.title}</span></Link>}
      </nav>

      <div className="nt-actions" role="group" aria-label="Note actions">
        {previous ? <Link className="nt-action" to={topicHref(subject, previous)} aria-label={`Previous: ${previous.title}`}><BackIcon /><span>Previous</span></Link> : <span className="nt-action is-disabled" aria-hidden="true"><BackIcon /><span>Previous</span></span>}
        <button type="button" className={`nt-action nt-action--done${finished ? ' is-done' : ''}`} aria-pressed={finished} onClick={toggleDone}><CircleCheckIcon /><span className="nt-long">{finished ? 'Completed' : 'Mark complete'}</span><span className="nt-short">{finished ? 'Done' : 'Complete'}</span></button>
        {next ? <Link className="nt-action nt-action--next" to={topicHref(subject, next)} aria-label={`Next: ${next.title}`}><span className="nt-long">{next.title}</span><span className="nt-short">Next</span><ArrowIcon /></Link> : <Link className="nt-action nt-action--next" to={`/notes/${subject.slug}/`}><span>Back to roadmap</span><ArrowIcon /></Link>}
      </div>
    </article>

    <aside className="nt-doc-toc" aria-label="On this page">
      {headings.length > 0 && <div className="nt-toc-card">
        <div className="nt-toc-head"><p className="nt-toc-title">Table of contents</p><span>{left ? `${left} min left` : 'Done reading'}</span></div>
        <PageToc headings={headings} active={active} onJump={jump} />
      </div>}
      <button type="button" className="nt-top" onClick={() => scrollTo(0)}><UpIcon /> Back to top</button>
    </aside>
    </div></div>
  </div>
}

/* ---------- Page ---------- */

export function NotesPage() {
  const { subject: slug, topic: topicSlug } = useParams()
  const [params] = useSearchParams()
  const { hash } = useLocation()
  const legacyTopic = params.get('topic')
  const subject = NOTE_SUBJECTS.find(item => item.slug === slug)
  const topic = topicSlug ? subject?.topics.find(item => item.slug === topicSlug) : undefined
  const lenis = useLenisRef()
  const view = useRef('')

  // Moving between the library, a roadmap and a note starts each view at its top.
  useEffect(() => {
    const key = `${slug}/${topicSlug}`
    if (view.current && view.current !== key) {
      if (lenis.current) lenis.current.scrollTo(0, { immediate: true })
      else window.scrollTo(0, 0)
    }
    view.current = key
  }, [slug, topicSlug, lenis])

  if (slug && !subject) return <NotFound />
  // Notes used to live at /notes/<subject>/?topic=<slug>; nginx answers those with a 301, and this covers app links.
  if (subject && !topicSlug && legacyTopic !== null) {
    return <Navigate replace to={(/^[a-z0-9-]+$/.test(legacyTopic) ? notePath(subject.slug, legacyTopic) : `/notes/${subject.slug}/`) + hash} />
  }
  if (topicSlug && !topic) return <NotFound />
  const mode = topic ? 'reader' : subject ? 'roadmap' : 'library'
  return <div className={`ch-home nt-page nt-page--${mode}`}><PageFrame wide>
    {subject && topic ? <Reader subject={subject} topic={topic} /> : subject ? <Roadmap subject={subject} /> : <LibraryView />}
  </PageFrame></div>
}
