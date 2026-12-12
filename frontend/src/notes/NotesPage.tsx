import { useEffect, useId, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageFrame, SearchIcon } from '../content-pages/shared'
import { useSeo } from '../seo/useSeo'
import { pageSeo } from '../seo/site'
import { NotFound } from '../pages/NotFound'
import { useLenisRef } from '../lib/lenis-context'
import { NOTE_COUNT, NOTE_SUBJECTS, isPublishedNote, notesMeta, readMinutes, subjectMinutes, type NoteArticle, type NoteSubject, type NoteTopic } from './catalog'
import { enhanceArticle, highlight, notePath, type ArticleHeading, type CodeLanguage } from './article'
import { cachedNoteArticle, loadNoteArticle } from './article-store'
import './notes.css'

const GLYPHS: Record<string, string> = { python: 'Py', sql: 'SQL', 'machine-learning': 'ML', dl: 'DL', 'agentic-ai': 'AI', html: '</>', 'generative-ai': 'Gen' }
const FIRST_TOPICS = 24
const NO_HEADINGS: ArticleHeading[] = []
const pad = (value: number) => String(value).padStart(2, '0')
const topicHref = (subject: NoteSubject, topic: NoteTopic) => notePath(subject.slug, topic.slug)
const hours = (minutes: number) => minutes < 90 ? `${minutes} min` : `${Math.round(minutes / 60)} hrs`
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Icons ---------- */

const icon = (path: ReactNode, size = 16) => <svg className="ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>
const ArrowIcon = () => icon(<path d="M5 12h14m-6-6 6 6-6 6" />)
const BackIcon = () => icon(<path d="M19 12H5m6 6-6-6 6-6" />)
const ClockIcon = () => icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, 14)
const LinkIcon = () => icon(<path d="M10 14a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1M14 10a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1" />, 14)
const MenuIcon = () => icon(<path d="M4 6h16M4 12h16M4 18h10" />)
const CloseIcon = () => icon(<path d="M6 6l12 12M18 6 6 18" />)
const UpIcon = () => icon(<path d="m6 15 6-6 6 6" />, 14)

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

/** Instant topic search with a keyboard-navigable suggestion list (ARIA combobox). */
function TopicSearch({ entries, label, placeholder, showSubject }: { entries: SearchEntry[]; label: string; placeholder: string; showSubject?: boolean }) {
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
    <label className="nt-hero-search">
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
          <span className="nt-suggest-text"><strong>{entry.topic.title}</strong>{showSubject && <small>{entry.subject.title} notes</small>}</span>
          <span className="nt-suggest-time">{readMinutes(entry.topic.wordCount)} min</span>
        </li>)}
      </ul>
      {results.length === 0 && <p className="nt-suggest-empty">No topics match “{query.trim()}”. Try a shorter keyword.</p>}
    </div>
    <span className="sr-only" role="status">{expanded ? `${results.length} matching topics` : ''}</span>
  </form>
}

/* ---------- Hero ---------- */

type Snippet = { file: string; language: CodeLanguage; code: string; output?: string }
const PYTHON_SNIPPET: Snippet = {
  file: 'average.py', language: 'python', output: 'Average: 85.0',
  code: `# Functions, lists and f-strings
def average(marks: list[float]) -> float:
    # Return the mean of a list of marks
    return sum(marks) / len(marks)

scores = [78, 92, 85]
print(f"Average: {average(scores):.1f}")`,
}
const SNIPPETS: Record<string, Snippet> = {
  python: PYTHON_SNIPPET,
  sql: {
    file: 'enrollments.sql', language: 'sql',
    code: `-- Learners per course, most popular first
SELECT course, COUNT(*) AS learners
FROM enrollments
WHERE status = 'active'
GROUP BY course
HAVING COUNT(*) > 10
ORDER BY learners DESC;`,
  },
  'machine-learning': {
    file: 'regression.py', language: 'python', output: '[11.]',
    code: `from sklearn.linear_model import LinearRegression

# Fit y = 2x + 1 from four examples
X = [[1], [2], [3], [4]]
y = [3, 5, 7, 9]
model = LinearRegression().fit(X, y)
print(model.predict([[5]]))`,
  },
  dl: {
    file: 'activations.py', language: 'python', output: '[0.  0.5 3. ]',
    code: `import numpy as np

def relu(x):
    # Keep positives, zero out negatives
    return np.maximum(0, x)

z = np.array([-2.0, 0.5, 3.0])
print(relu(z))`,
  },
  'agentic-ai': {
    file: 'agent_step.py', language: 'python', output: "{'tool': 'add', 'observation': 5}",
    code: `tools = {"add": lambda a, b: a + b}

def act(tool, *args):
    # One agent step: call a tool, observe the result
    observation = tools[tool](*args)
    return {"tool": tool, "observation": observation}

print(act("add", 2, 3))`,
  },
  html: {
    file: 'index.html', language: 'html',
    code: `<article class="note">
  <h2>Semantic HTML</h2>
  <p>Use the element that <em>means</em> what it shows.</p>
  <a href="/notes/html/">Keep learning</a>
</article>`,
  },
  'generative-ai': {
    file: 'prompt.py', language: 'python', output: 'Explain embeddings in two sentences.',
    code: `template = "Explain {topic} in two sentences."

def build_prompt(topic: str) -> str:
    # Fill the template before calling a model
    return template.format(topic=topic)

print(build_prompt("embeddings"))`,
  },
}

/** A realistic, decorative editor window. Its numbers come from the catalog. */
function CodeVisual({ snippet, stats }: { snippet: Snippet; stats: [string, string][] }) {
  const lines = useMemo(() => snippet.code.split('\n').map(line => highlight(line, snippet.language)), [snippet])
  return <div className="nt-visual" aria-hidden="true">
    <div className="nt-editor">
      <div className="nt-editor-bar"><span className="nt-dots"><i /><i /><i /></span><span className="nt-editor-file">{snippet.file}</span><span className="nt-editor-lang">{snippet.language === 'html' ? 'HTML' : snippet.language === 'sql' ? 'SQL' : 'Python 3'}</span></div>
      <pre className="nt-editor-code"><code>{lines.map((line, index) => <span className="nt-line" key={index} dangerouslySetInnerHTML={{ __html: line || ' ' }} />)}</code></pre>
      {snippet.output && <div className="nt-editor-out"><span>Output</span><code>{snippet.output}</code></div>}
    </div>
    <div className="nt-float nt-float--a"><b>{stats[0][0]}</b><span>{stats[0][1]}</span></div>
    <div className="nt-float nt-float--b"><span className="nt-float-dot" /><span>{stats[1][1]}</span><b>{stats[1][0]}</b></div>
  </div>
}

function NotesHero({ crumbs, eyebrow, title, lead, search, actions, facts, visual }: { crumbs?: ReactNode; eyebrow: string; title: string; lead: string; search: ReactNode; actions: ReactNode; facts: string[]; visual: ReactNode }) {
  return <header className="nt-hero">
    <div className="nt-hero-in">
      <div className="nt-hero-copy">
        {crumbs}
        <p className="nt-eyebrow">{eyebrow}</p>
        <h1 id="nt-title">{title}</h1>
        <p className="nt-lead">{lead}</p>
        {search}
        <div className="nt-actions">{actions}</div>
        <ul className="nt-facts" aria-label="At a glance">{facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
      </div>
      {visual}
    </div>
  </header>
}

/* ---------- Subject page: topic explorer ---------- */

function TopicExplorer({ subject }: { subject: NoteSubject }) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const tokens = tokensOf(query)
  const matching = subject.topics.map((topic, index) => ({ topic, number: index + 1 })).filter(item => topicMatches(tokens, item.topic))
  const shown = tokens.length || expanded ? matching : matching.slice(0, FIRST_TOPICS)
  const field = subject.slug === 'python' ? 'programming' : 'topics'

  return <section className="nt-explorer" id="topics" aria-labelledby="nt-topics-title">
    <div className="nt-section-head">
      <div>
        <p className="nt-eyebrow">{subject.topics.length} topics · {subject.description}</p>
        <h2 id="nt-topics-title">Explore {subject.title} Topics</h2>
        <p>Everything you need to learn {subject.title}, from fundamentals to advanced {field}.</p>
      </div>
      <label className="nt-filter"><SearchIcon /><span className="sr-only">Search topics</span>
        <input type="search" value={query} placeholder="Filter topics by keyword…" onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery('') } }} />
      </label>
    </div>
    <p className="nt-count" role="status">{tokens.length ? `${matching.length} of ${subject.topics.length} topics match` : `Showing ${shown.length} of ${subject.topics.length} topics`}</p>
    {shown.length > 0 && <ol className="nt-topic-grid">
      {shown.map(({ topic, number }) => <li key={topic.slug}>
        <Link className="nt-topic-card" to={topicHref(subject, topic)}>
          <span className="nt-topic-top"><span className="nt-topic-num" aria-hidden="true">{pad(number)}</span><span className="nt-topic-time"><ClockIcon />{readMinutes(topic.wordCount)} min read</span></span>
          <h3>{topic.title}</h3>
          {topic.description && <p>{topic.description}</p>}
          <span className="nt-topic-go">Read note <ArrowIcon /></span>
        </Link>
      </li>)}
    </ol>}
    {matching.length === 0 && <div className="nt-empty" role="status"><h3>No topics match “{query.trim()}”.</h3><p>Try a different keyword or browse every topic.</p><button className="nt-btn nt-btn--ghost" type="button" onClick={() => setQuery('')}>Clear search</button></div>}
    {!tokens.length && !expanded && matching.length > FIRST_TOPICS && <div className="nt-more"><button className="nt-btn nt-btn--ghost" type="button" onClick={() => setExpanded(true)}>Show all {subject.topics.length} topics</button></div>}
  </section>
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
    // Headings keep clear of the sticky site header (its height plus breathing room).
    // An absolute position is used because Lenis measured element targets short of the heading here.
    if (lenis.current) {
      lenis.current.resize()
      lenis.current.scrollTo(target === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY - 92, { immediate })
    }
    else if (target === 0) window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' })
    else target.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth', block: 'start' })
  }
}

/** An in-page link that scrolls with the same header offset as the reader's table of contents. */
function JumpLink({ to, children }: { to: string; children: ReactNode }) {
  const scrollTo = useScrollTo()
  return <a className="nt-btn" href={`#${to}`} onClick={event => {
    const target = document.getElementById(to)
    if (!target) return
    event.preventDefault()
    scrollTo(target)
  }}>{children}</a>
}

function DocNav({ subject, current, onNavigate }: { subject: NoteSubject; current?: NoteTopic; onNavigate?: () => void }) {
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const tokens = tokensOf(query)
  const visible = subject.topics.map((topic, index) => ({ topic, number: index + 1 })).filter(item => topicMatches(tokens, item.topic))

  useEffect(() => {
    const box = list.current
    const active = box?.querySelector<HTMLElement>('[aria-current="page"]')
    if (box && active) box.scrollTop = Math.max(0, active.offsetTop - box.clientHeight / 2 + active.offsetHeight / 2)
  }, [current?.slug])

  return <div className="nt-nav">
    <Link className="nt-nav-subject" to={`/notes/${subject.slug}/`} onClick={onNavigate}>
      <span className={`nt-glyph nt-glyph--${subject.slug}`} aria-hidden="true">{GLYPHS[subject.slug]}</span>
      <span><strong>{subject.title} Notes</strong><small>{subject.topics.length} topics · All topics</small></span>
    </Link>
    <label className="nt-filter nt-filter--nav"><SearchIcon /><span className="sr-only">Search topics</span>
      <input type="search" value={query} placeholder="Search topics…" onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); event.stopPropagation(); setQuery('') } }} />
    </label>
    <p className="nt-nav-count" role="status">{tokens.length ? `${visible.length} of ${subject.topics.length} topics` : `${subject.topics.length} topics`}</p>
    <div className="nt-nav-list" ref={list} data-lenis-prevent>
      <nav aria-label={`${subject.title} topics`}>
        <ol>
          {visible.map(({ topic, number }) => <li key={topic.slug}>
            <Link to={topicHref(subject, topic)} aria-current={current?.slug === topic.slug ? 'page' : undefined} onClick={onNavigate}>
              <span aria-hidden="true">{pad(number)}</span><span>{topic.title}</span>
            </Link>
          </li>)}
        </ol>
      </nav>
      {visible.length === 0 && <div className="nt-nav-empty"><p>No topics found.</p><button type="button" onClick={() => setQuery('')}>Clear search</button></div>}
    </div>
  </div>
}

function PageToc({ headings, active, onJump }: { headings: ArticleHeading[]; active: string; onJump: (id: string) => void }) {
  return <ol className="nt-toc-list">
    {headings.map(heading => <li key={heading.id} className={heading.level === 3 ? 'is-sub' : undefined}>
      <a href={`#${heading.id}`} aria-current={active === heading.id ? 'location' : undefined} onClick={event => { event.preventDefault(); onJump(heading.id) }}>{heading.text}</a>
    </li>)}
  </ol>
}

function Reader({ subject, topic }: { subject: NoteSubject; topic: NoteTopic }) {
  const index = subject.topics.indexOf(topic)
  const { article, failed, retry } = useArticle(subject.slug, topic.slug)
  const enhanced = useMemo(() => article ? enhanceArticle(article.html, subject.slug, isPublishedNote) : null, [article, subject.slug])
  useSeo(useMemo(() => pageSeo(notesMeta(subject, topic, article?.html)), [subject, topic, article]))
  const headings = enhanced?.headings ?? NO_HEADINGS
  const [active, setActive] = useState('')
  const [message, setMessage] = useState({ topic: '', text: '' })
  const status = message.topic === topic.slug ? message.text : ''
  const setStatus = (text: string) => setMessage({ topic: topic.slug, text })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawer = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const inlineToc = useRef<HTMLDetailsElement>(null)
  const navigate = useNavigate()
  const scrollTo = useScrollTo()
  const previous = index > 0 ? subject.topics[index - 1] : undefined
  const next = index < subject.topics.length - 1 ? subject.topics[index + 1] : undefined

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

  useEffect(() => {
    if (!headings.length) return
    let frame = 0
    const update = () => {
      frame = 0
      let current = headings[0].id
      for (const heading of headings) {
        const element = document.getElementById(heading.id)
        if (element && element.getBoundingClientRect().top <= 140) current = heading.id
        else break
      }
      setActive(current)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [headings])

  function jump(id: string) {
    const target = document.getElementById(id)
    if (!target) return
    if (inlineToc.current) inlineToc.current.open = false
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

  function onBodyClick(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    const copy = target.closest<HTMLButtonElement>('[data-copy-code]')
    if (copy) {
      const pre = copy.closest('.nt-code')?.querySelector('pre')
      const done = (label: string) => {
        copy.textContent = label
        copy.classList.add('is-done')
        window.setTimeout(() => { copy.textContent = 'Copy'; copy.classList.remove('is-done') }, 1800)
      }
      navigator.clipboard.writeText(pre?.textContent ?? '').then(() => { done('Copied'); setStatus('Code copied to clipboard') }, () => {
        if (pre) window.getSelection()?.selectAllChildren(pre)
        done('Press Ctrl+C')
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

  return <div className="nt-doc">
    <aside className="nt-doc-nav" aria-label="Notebook navigation"><DocNav subject={subject} current={topic} /></aside>

    <dialog className="nt-drawer" ref={drawer} aria-label={`${subject.title} topics`} onClose={() => setDrawerOpen(false)} onClick={event => { if (event.target === event.currentTarget) closeDrawer() }}>
      {drawerOpen && <div className="nt-drawer-in">
        <div className="nt-drawer-head"><strong>Topics</strong><button type="button" className="nt-icon-btn" aria-label="Close topics" onClick={closeDrawer}><CloseIcon /></button></div>
        <DocNav subject={subject} current={topic} onNavigate={closeDrawer} />
      </div>}
    </dialog>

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

      <header className="nt-doc-head">
          <p className="nt-eyebrow">Note {pad(index + 1)} · {subject.title}</p>
          <h1 id="nt-title" ref={title} tabIndex={-1}>{topic.title}</h1>
          {topic.description && <p className="nt-doc-lead">{topic.description}</p>}
          <div className="nt-doc-meta">
            <span><ClockIcon /> {readMinutes(article?.wordCount ?? topic.wordCount)} min read</span>
            <span>Note {index + 1} of {subject.topics.length}</span>
            <span>Free learning note</span>
            <button type="button" onClick={copyLink}><LinkIcon /> Copy link</button>
          </div>
          <span className="nt-status" role="status">{status}</span>
        </header>

        {headings.length > 1 && <details className="nt-toc-inline" ref={inlineToc}>
          <summary>On this page <span>{headings.length} sections</span></summary>
          <PageToc headings={headings} active={active} onJump={jump} />
        </details>}

        {failed ? <div className="nt-empty" role="alert">
          <h3>This note couldn’t be loaded.</h3>
          <p>Check your connection and try again. Your place in the notebook is saved.</p>
          <button className="nt-btn" type="button" onClick={retry}>Try again</button>
        </div> : enhanced ? <div className="nt-article-body" onClick={onBodyClick} dangerouslySetInnerHTML={{ __html: enhanced.html }} />
          : <div className="nt-loading" role="status"><span>Opening your note…</span><i /><i /><i /><i /></div>}

        <nav className="nt-pager" aria-label="Adjacent notes">
          {previous ? <Link className="nt-pager-link" to={topicHref(subject, previous)}><small><BackIcon /> Previous</small><span>{previous.title}</span></Link> : <span />}
          {next && <Link className="nt-pager-link nt-pager-link--next" to={topicHref(subject, next)}><small>Next <ArrowIcon /></small><span>{next.title}</span></Link>}
        </nav>
    </article>

    <aside className="nt-doc-toc" aria-label="On this page">
      {headings.length > 0 && <>
        <p className="nt-toc-title">On this page</p>
        <PageToc headings={headings} active={active} onJump={jump} />
      </>}
      <button type="button" className="nt-top" onClick={() => scrollTo(0)}><UpIcon /> Back to top</button>
    </aside>
  </div>
}

/* ---------- Page ---------- */

function SubjectView({ subject }: { subject: NoteSubject }) {
  const entries = useMemo(() => subject.topics.map((topic, index) => ({ subject, topic, number: index + 1 })), [subject])
  useSeo(useMemo(() => pageSeo(notesMeta(subject)), [subject]))
  const minutes = subjectMinutes(subject)
  return <>
    <NotesHero
      crumbs={<nav className="nt-crumbs nt-crumbs--hero" aria-label="Breadcrumb"><ol><li><Link to="/notes/">Notes</Link></li><li><span aria-current="page">{subject.title}</span></li></ol></nav>}
      eyebrow={`The ${subject.title} notebook`}
      title={`${subject.title} Notes`}
      lead={`Learn ${subject.title} through practical explanations, structured examples and hands-on coding concepts.`}
      search={<TopicSearch entries={entries} label={`Search ${subject.title} topics`} placeholder={`Search ${subject.topics.length} ${subject.title} topics…`} />}
      actions={<>
        <JumpLink to="topics">Explore {subject.title} Notes <ArrowIcon /></JumpLink>
        <Link className="nt-btn nt-btn--ghost" to="/notes/">Explore All Notes</Link>
      </>}
      facts={[`${subject.topics.length} topics`, `${hours(minutes)} of reading`, 'Free · No signup']}
      visual={<CodeVisual snippet={SNIPPETS[subject.slug] ?? PYTHON_SNIPPET} stats={[[String(subject.topics.length), 'topics'], [`${hours(minutes)}`, 'Reading time']]} />} />
    <TopicExplorer key={subject.slug} subject={subject} />
  </>
}

function LibraryView() {
  const { hash } = useLocation()
  const [query, setQuery] = useState('')
  const entries = useMemo(() => NOTE_SUBJECTS.flatMap(subject => subject.topics.map((topic, index) => ({ subject, topic, number: index + 1 }))), [])
  const totalMinutes = useMemo(() => NOTE_SUBJECTS.reduce((total, subject) => total + subjectMinutes(subject), 0), [])
  useSeo(useMemo(() => pageSeo(notesMeta()), []))
  const visible = NOTE_SUBJECTS.filter(item => `${item.title} ${item.description} ${item.topics.map(topic => topic.title).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    if (!hash.startsWith('#subject-')) return
    const card = document.getElementById(hash.slice(1))
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'center' })
  }, [hash])

  return <>
    <NotesHero
      eyebrow="The Coding Hub notebook"
      title="Free Programming & AI Notes Library"
      lead="Learn Python, SQL, machine learning, deep learning and generative AI through practical explanations, structured examples and hands-on code."
      search={<TopicSearch entries={entries} label="Search all notes" placeholder={`Search ${NOTE_COUNT.toLocaleString('en-IN')} notes…`} showSubject />}
      actions={<>
        <JumpLink to="notebooks">Find your notebook <ArrowIcon /></JumpLink>
        <a className="nt-btn nt-btn--ghost" href="/#register">Book free demo</a>
      </>}
      facts={[`${NOTE_SUBJECTS.length} notebooks`, `${NOTE_COUNT.toLocaleString('en-IN')} learning notes`, 'Always free', 'No signup']}
      visual={<CodeVisual snippet={PYTHON_SNIPPET} stats={[[NOTE_COUNT.toLocaleString('en-IN'), 'notes'], [hours(totalMinutes), 'Reading time']]} />} />
    <section className="nt-explorer" id="notebooks" aria-labelledby="nt-library-title">
      <div className="nt-section-head">
        <div>
          <p className="nt-eyebrow">The library</p>
          <h2 id="nt-library-title">Pick a subject. Open a notebook.</h2>
          <p>{NOTE_SUBJECTS.length} notebooks · {NOTE_COUNT.toLocaleString('en-IN')} learning notes · Always free</p>
        </div>
        <label className="nt-filter"><SearchIcon /><span className="sr-only">Search notebooks</span>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Python, SQL, neural networks…"
            onKeyDown={event => { if (event.key === 'Escape' && query) { event.preventDefault(); setQuery('') } }} />
        </label>
      </div>
      <div className="nt-cards">
        {visible.map(item => <Link className={`nt-card nt-card--${item.slug}`} key={item.slug} id={`subject-${item.slug}`} to={`/notes/${item.slug}/`}>
          <span className="nt-card-top"><span className={`nt-glyph nt-glyph--${item.slug}`} aria-hidden="true">{GLYPHS[item.slug]}</span><span className="nt-topic-num" aria-hidden="true">{pad(NOTE_SUBJECTS.indexOf(item) + 1)}</span></span>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <span className="nt-card-bottom"><span>{item.topics.length} notes · {hours(subjectMinutes(item))}</span><span className="nt-topic-go">Open notebook <ArrowIcon /></span></span>
        </Link>)}
      </div>
      {visible.length === 0 && <div className="nt-empty" role="status"><h3>No notebooks found.</h3><p>Try a subject or topic like Python, SQL or AI.</p><button className="nt-btn nt-btn--ghost" type="button" onClick={() => setQuery('')}>Show all notebooks</button></div>}
    </section>
  </>
}

export function NotesPage() {
  const { subject: slug, topic: topicSlug } = useParams()
  const [params] = useSearchParams()
  const { hash } = useLocation()
  const legacyTopic = params.get('topic')
  const subject = NOTE_SUBJECTS.find(item => item.slug === slug)
  const topic = topicSlug ? subject?.topics.find(item => item.slug === topicSlug) : undefined
  const lenis = useLenisRef()
  const view = useRef('')

  // Moving between the library, a topic grid and a note starts each view at its top.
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
  return <div className={`ch-home nt-page${topic ? ' nt-page--reader' : ''}`}><PageFrame wide>
    {subject && topic ? <Reader subject={subject} topic={topic} /> : subject ? <SubjectView subject={subject} /> : <LibraryView />}
  </PageFrame></div>
}
