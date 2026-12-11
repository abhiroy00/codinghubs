/** Reader enhancements for imported note HTML: heading anchors, labelled code blocks and syntax highlighting. */

export type CodeLanguage = 'python' | 'sql' | 'html' | 'css' | 'javascript' | 'bash' | 'text'
export type ArticleHeading = { id: string; text: string; level: 2 | 3 }

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = { python: 'Python', sql: 'SQL', html: 'HTML', css: 'CSS', javascript: 'JavaScript', bash: 'Shell', text: 'Text' }

type Rule = [token: string, pattern: RegExp]

const NUMBER: Rule = ['number', /\b(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?j?)\b/iy]
const CALL: Rule = ['function', /[A-Za-z_]\w*(?=\()/y]

const RULES: Record<Exclude<CodeLanguage, 'text'>, Rule[]> = {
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
  if (language === 'text') return escapeHtml(code)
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

const RESERVED_IDS = new Set(['main', 'root', 'topics', 'notebooks', 'nt-title'])

function slugify(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 64)
}

/** Prepares trusted, validated note HTML for the reader. Browser-only: it uses DOMParser. */
export function enhanceArticle(html: string, subject: string) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild as HTMLElement
  const used = new Set(RESERVED_IDS)
  const headings: ArticleHeading[] = []

  root.querySelectorAll('h2, h3').forEach(heading => {
    const text = heading.textContent?.replace(/\s+/g, ' ').trim()
    if (!text) return
    const base = slugify(text) || 'section'
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    heading.id = id
    headings.push({ id, text, level: heading.tagName === 'H2' ? 2 : 3 })
  })

  root.querySelectorAll('pre').forEach(pre => {
    const code = (pre.textContent ?? '').replace(/\n+$/, '')
    const language = detectLanguage(code, subject)
    const block = doc.createElement('div')
    block.className = `nt-code nt-code--${language}`
    block.innerHTML = `<div class="nt-code-bar"><span class="nt-code-lang">${LANGUAGE_LABELS[language]}</span><button type="button" class="nt-code-copy" data-copy-code aria-label="Copy ${LANGUAGE_LABELS[language]} code">Copy</button></div>`
    const body = doc.createElement('pre')
    body.tabIndex = 0
    const inner = doc.createElement('code')
    inner.innerHTML = highlight(code, language)
    body.append(inner)
    block.append(body)
    pre.replaceWith(block)
  })

  root.querySelectorAll('table').forEach(table => {
    const scroller = doc.createElement('div')
    scroller.className = 'nt-table'
    scroller.tabIndex = 0
    table.replaceWith(scroller)
    scroller.append(table)
  })

  return { html: root.innerHTML, headings }
}
