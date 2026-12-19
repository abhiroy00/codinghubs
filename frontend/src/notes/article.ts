/** Reader enhancements for imported note HTML: heading anchors, labelled code blocks and syntax highlighting. */

export type CodeLanguage = 'python' | 'sql' | 'html' | 'css' | 'javascript' | 'bash' | 'diagram' | 'text'
export type ArticleHeading = { id: string; text: string; level: 2 | 3 }

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = { python: 'Python', sql: 'SQL', html: 'HTML', css: 'CSS', javascript: 'JavaScript', bash: 'Shell', diagram: 'Diagram', text: 'Text' }

type Rule = [token: string, pattern: RegExp]

const NUMBER: Rule = ['number', /\b(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?j?)\b/iy]
const CALL: Rule = ['function', /[A-Za-z_]\w*(?=\()/y]

const RULES: Record<Exclude<CodeLanguage, 'text' | 'diagram'>, Rule[]> = {
  python: [
    ['comment', /#[^\n]*/y],
    ['string', /(?:\b[rbuf]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/iy],
    ['decorator', /@[A-Za-z_][\w.]*/y],
    ['keyword', /\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|None|True|False)\b/y],
    ['builtin', /\b(?:print|len|range|int|float|str|bool|list|dict|set|tuple|type|input|open|enumerate|zip|map|filter|sum|min|max|abs|round|sorted|isinstance|super|self)\b/y],
    NUMBER,
    CALL,
  ],
  sql: [
    ['comment', /--[^\n]*|\/\*[\s\S]*?\*\//y],
    ['string', /'(?:''|[^'])*'/y],
    ['keyword', /\b(?:select|from|where|and|or|not|in|is|null|as|on|join|inner|left|right|full|outer|cross|group|by|order|having|limit|offset|insert|into|values|update|set|delete|create|table|view|index|drop|alter|add|column|primary|foreign|key|references|unique|default|check|constraint|distinct|union|all|case|when|then|else|end|between|like|exists|asc|desc|with|begin|commit|rollback|transaction|int|integer|varchar|char|text|date|decimal|numeric|float|boolean|auto_increment|serial|over|partition|true|false)\b/iy],
    NUMBER,
    CALL,
  ],
  html: [
    ['comment', /<!--[\s\S]*?-->/y],
    ['tag', /<\/?[A-Za-z][\w-]*|\/?>/y],
    ['attr', /[A-Za-z_:@][\w:.-]*(?==)/y],
    ['string', /(?<==)\s*(?:"[^"]*"|'[^']*')/y],
  ],
  css: [
    ['comment', /\/\*[\s\S]*?\*\//y],
    ['string', /"[^"\n]*"|'[^'\n]*'/y],
    ['attr', /[\w-]+(?=\s*:[^:])/y],
    ['number', /#[\da-f]{3,8}\b|-?\d*\.?\d+(?:px|rem|em|%|vh|vw|s|ms|fr|deg)?\b/iy],
  ],
  javascript: [
    ['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ['string', /`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y],
    ['keyword', /\b(?:const|let|var|function|return|if|else|for|while|of|in|new|class|extends|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|null|undefined|true|false|this)\b/y],
    NUMBER,
    CALL,
  ],
  bash: [
    ['comment', /#[^\n]*/y],
    ['string', /"(?:\\.|[^"\\])*"|'[^']*'/y],
    ['keyword', /^\s*(?:\$\s*)?(?:pip3?|npm|npx|python3?|conda|git|cd|ls|mkdir|export|curl|uvicorn|streamlit|docker)\b/my],
  ],
}
const FALLBACK = /[A-Za-z_]\w*|\s+|[\s\S]/y

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Returns escaped HTML with `tk-*` spans; unknown text passes through escaped. */
export function highlight(code: string, language: CodeLanguage) {
  if (language === 'text' || language === 'diagram') return escapeHtml(code)
  const rules = RULES[language]
  let html = ''
  let index = 0
  scan: while (index < code.length) {
    for (const [token, pattern] of rules) {
      pattern.lastIndex = index
      const match = pattern.exec(code)
      if (match?.[0]) {
        html += `<span class="tk-${token}">${escapeHtml(match[0])}</span>`
        index += match[0].length
        continue scan
      }
    }
    FALLBACK.lastIndex = index
    const plain = FALLBACK.exec(code)![0]
    html += escapeHtml(plain)
    index += plain.length
  }
  return html
}

const PYTHON_SIGNS = /^\s*(?:import \w|from [\w.]+ import|def |class \w|print\(|for .+ in .+:|while .+:|if .+:|return\b|@\w|#)|^\s*[A-Za-z_][\w.[\]'"]*\s*[+\-*/]?=\s*\S/m
const SQL_SIGNS = /^\s*(?:select|insert\s+into|update\s+\w+\s+set|delete\s+from|create\s+(?:table|view|index|database)|alter\s+table|drop\s+table|with\s+\w+\s+as)\b/im

/** Picks a language from the code itself, using the notebook's subject only to break ties. */
export function detectLanguage(code: string, subject: string): CodeLanguage {
  const source = code.trim()
  // Box-drawing characters and arrows mean an ASCII diagram, whose layout must be kept exactly.
  if (/[─-╿▲-◄←-⇿]/.test(source)) return 'diagram'
  if (/^(?:\$\s|pip3? install|npm (?:install|run)|npx |conda |python3? -m )/m.test(source)) return 'bash'
  if (/^<(?:!--|!doctype|\/?[a-z][\w-]*[\s>/])/i.test(source)) return 'html'
  if (SQL_SIGNS.test(source)) return 'sql'
  if (subject === 'html') {
    if (/\b(?:const|let|function|document\.|=>|console\.)/.test(source)) return 'javascript'
    if (/[^{}]+\{[^}]*:[^}]*;?\s*\}/.test(source)) return 'css'
    return 'text'
  }
  return PYTHON_SIGNS.test(source) ? 'python' : 'text'
}

// Fence languages used in authored Markdown (```yaml …), as [highlighter, label]. Config formats are shown unwrapped
// without highlighting; `text` is left to detection so ASCII diagrams are still recognised.
const FENCE_LANGUAGES: Record<string, [CodeLanguage, string]> = {
  python: ['python', 'Python'], py: ['python', 'Python'], sql: ['sql', 'SQL'], javascript: ['javascript', 'JavaScript'],
  js: ['javascript', 'JavaScript'], typescript: ['javascript', 'TypeScript'], ts: ['javascript', 'TypeScript'],
  bash: ['bash', 'Shell'], sh: ['bash', 'Shell'], shell: ['bash', 'Shell'], html: ['html', 'HTML'], css: ['css', 'CSS'],
  csv: ['text', 'CSV'], json: ['diagram', 'JSON'], yaml: ['diagram', 'YAML'], nginx: ['diagram', 'Nginx'], dockerfile: ['diagram', 'Dockerfile'],
  http: ['diagram', 'HTTP'], ini: ['diagram', 'Config'], toml: ['diagram', 'TOML'], go: ['diagram', 'Go'], java: ['diagram', 'Java'],
  graphql: ['diagram', 'GraphQL'], protobuf: ['diagram', 'Protobuf'],
}

/**
 * A Jupyter-style notebook: ```ipynb blocks hold one or more cells separated by a `#cell` line. Inside a cell, lines after
 * `#out` are printed output, after `#res` the Out[n] value and after `#err` an error traceback line.
 */
function notebook(code: string, nextCell: () => number) {
  const cells = code.split(/^#cell[ \t]*$/m).map(cell => cell.replace(/^\n+|\n+$/g, '')).filter(Boolean)
  const body = cells.map(cell => {
    const n = nextCell()
    const [source, ...rest] = cell.split(/^#(out|res|err)[ \t]*$/m)
    let html = `<div class="nb-cell"><div class="nb-in"><span class="nb-prompt" aria-hidden="true">In&nbsp;[${n}]:</span><pre tabindex="0"><code>${highlight(source.replace(/\n+$/, ''), 'python')}</code></pre></div>`
    for (let i = 0; i < rest.length; i += 2) {
      const kind = rest[i]
      const text = escapeHtml((rest[i + 1] ?? '').replace(/^\n+|\n+$/g, ''))
      html += kind === 'res'
        ? `<div class="nb-out nb-res"><span class="nb-prompt nb-prompt--out" aria-hidden="true">Out[${n}]:</span><pre>${text}</pre></div>`
        : `<div class="nb-out${kind === 'err' ? ' nb-err' : ''}"><span class="nb-prompt" aria-hidden="true"></span><pre>${text}</pre></div>`
    }
    return html + '</div>'
  }).join('')
  return `<div class="nt-code nb" role="group" aria-label="Jupyter notebook example"><div class="nb-bar"><span class="nb-logo">Jupyter</span><span class="nb-name">Untitled.ipynb</span><span class="nb-kernel">Python 3 (ipykernel)</span><button type="button" class="nt-code-copy" data-copy-code aria-label="Copy notebook code">Copy</button></div><div class="nb-body">${body}</div></div>`
}

const RESERVED_IDS = new Set(['main', 'root', 'topics', 'notebooks', 'nt-title'])

function slugify(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 64)
}

// Imported notes only contain these entities (validate:notes checks the HTML is otherwise plain and safe).
const decodeHtml = (value: string) => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
const plainText = (html: string) => decodeHtml(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()

/** Where a note links, by its own URL: `/notes/<subject>/<topic>/`. */
export const notePath = (subject: string, topic: string) => `/notes/${subject}/${topic}/`

/**
 * Imported notes link to each other with the old `/notes/<subject>/?topic=<slug>` form. Links to published notes
 * become note URLs; links to notes that were never published fall back to their subject, so none of them 404.
 */
export function rewriteNoteLinks(html: string, published: (subject: string, topic: string) => boolean) {
  return html.replace(/href="\/notes\/([a-z0-9-]+)\/\?topic=([a-z0-9-]+)(#[^"]*)?"/g, (_, subject: string, topic: string, hash = '') =>
    `href="${published(subject, topic) ? notePath(subject, topic) + hash : `/notes/${subject}/`}"`)
}

/**
 * Prepares trusted, validated note HTML for the reader: heading anchors (leading h3s become h2s so the outline
 * never skips a level under the page's h1), labelled and highlighted code blocks, scrollable tables.
 * String-based so the build-time prerender and the browser produce identical markup.
 */
export function enhanceArticle(html: string, subject: string, published: (subject: string, topic: string) => boolean = () => true) {
  const used = new Set(RESERVED_IDS)
  const headings: ArticleHeading[] = []
  let seenH2 = false

  const output = rewriteNoteLinks(html, published)
    .replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, tag: string, inner: string) => {
      const level: 2 | 3 = tag === '2' || !seenH2 ? 2 : 3
      if (level === 2) seenH2 = true
      const text = plainText(inner)
      if (!text) return `<h${level}>${inner}</h${level}>`
      const base = slugify(text) || 'section'
      let id = base
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`
      used.add(id)
      headings.push({ id, text, level })
      return `<h${level} id="${id}">${inner}</h${level}>`
    })
    .replace(/<pre><code(?: class="language-([a-z0-9+-]+)")?>([\s\S]*?)<\/code><\/pre>/g, (_, hint: string | undefined, inner: string) => {
      const code = decodeHtml(inner.replace(/<[^>]+>/g, '')).replace(/\n+$/, '')
      if (hint === 'ipynb') { let cell = 0; return notebook(code, () => ++cell) }
      // Authored notes name each block's language; imported notes are detected from their content.
      const named = hint ? FENCE_LANGUAGES[hint] : undefined
      const language = named?.[0] ?? detectLanguage(code, subject)
      // Every Python example in the Python notebook reads as a Jupyter notebook cell, on a white background.
      if (subject === 'python' && (!hint || hint === 'python')) { let cell = 0; return notebook(code, () => ++cell) }
      const label = named?.[1] ?? LANGUAGE_LABELS[language]
      return `<div class="nt-code nt-code--${language}${subject === 'sql' ? ' nt-code--light' : ''}"><div class="nt-code-bar"><span class="nt-code-lang">${label}</span><button type="button" class="nt-code-copy" data-copy-code aria-label="Copy ${label} code">Copy</button></div><pre tabindex="0"><code>${highlight(code, language)}</code></pre></div>`
    })
    .replace(/<table\b/g, '<div class="nt-table" tabindex="0"><table')
    .replace(/<\/table>/g, '</table></div>')

  return { html: output, headings }
}

/**
 * A page title of at most 60 characters, so search results show it whole: "<Topic> – <Subject> Notes with Examples |
 * Coding Hubs", dropping words from the end of that pattern for long topics and shortening only the longest names.
 * The subject always stays, so the same topic in two notebooks never shares a title.
 */
export function noteTitle(topic: string, subject: string) {
  const candidates = [`${topic} – ${subject} Notes with Examples | Coding Hubs`, `${topic} – ${subject} Notes | Coding Hubs`, `${topic} – ${subject} Notes`]
  const fitting = candidates.find(title => title.length >= 25 && title.length <= 60)
  if (fitting) return fitting
  const suffix = ` – ${subject} Notes`
  const room = 60 - suffix.length - 1
  const space = topic.lastIndexOf(' ', room)
  return `${topic.slice(0, space > 10 ? space : room).replace(/[\s,:;–-]+$/, '')}…${suffix}`
}

/**
 * A 140–160 character meta description: the note's own summary, extended with its opening paragraphs until it is
 * long enough, so every description is specific to the note. Very short notes end with a note about the notebook.
 */
export function noteDescription(summary: string, html: string, subject: string) {
  const join = (a: string, b: string) => a ? `${a}${/[.!?:]$/.test(a) ? '' : '.'} ${b}` : b
  let text = summary.replace(/\s+/g, ' ').trim()
  if (text.length >= 140 && text.length <= 160) return text
  for (const match of html.matchAll(/<p>([\s\S]*?)<\/p>/g)) {
    if (text.length >= 140) break
    const paragraph = plainText(match[1])
    if (paragraph && !text.includes(paragraph)) text = join(text, paragraph)
  }
  for (const closing of [`Free ${subject} notes with clear explanations and code examples from Coding Hubs.`, `Part of the complete ${subject} notebook.`, 'Read it free, with no signup.']) {
    if (text.length < 140) text = join(text, closing)
  }
  if (text.length <= 160) return text
  // Cut at the last word boundary that still leaves at least 140 characters.
  const cut = text.slice(0, 157)
  const space = cut.lastIndexOf(' ')
  return `${(space >= 140 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, '')}…`
}
