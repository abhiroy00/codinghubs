import { describe, expect, it } from 'vitest'
import { detectLanguage, enhanceArticle, highlight, noteDescription, noteTitle, rewriteNoteLinks } from './article'

describe('detectLanguage', () => {
  it('reads the language from the code, using the subject only as a tie-breaker', () => {
    expect(detectLanguage('def greet(name):\n    print(name)', 'python')).toBe('python')
    expect(detectLanguage('SELECT name FROM students;', 'sql')).toBe('sql')
    expect(detectLanguage('select * from orders where id = 1', 'machine-learning')).toBe('sql')
    expect(detectLanguage('<p>Hello</p>', 'html')).toBe('html')
    expect(detectLanguage('const total = items.length', 'html')).toBe('javascript')
    expect(detectLanguage('p { color: red; }', 'html')).toBe('css')
    expect(detectLanguage('pip install numpy', 'dl')).toBe('bash')
    expect(detectLanguage('Prompt:\n"Summarise this review in one line."', 'generative-ai')).toBe('text')
  })
})

describe('highlight', () => {
  it('escapes everything and marks Python tokens', () => {
    const html = highlight('if x < 3:  # small\n    print("a<b")', 'python')
    expect(html).toContain('<span class="tk-keyword">if</span>')
    expect(html).toContain('<span class="tk-comment"># small</span>')
    expect(html).toContain('<span class="tk-string">"a&lt;b"</span>')
    expect(html).toContain('x &lt; ')
    expect(html).not.toMatch(/<(?!\/?span)/)
  })

  it('leaves keywords inside identifiers alone', () => {
    expect(highlight('format_in = 1', 'python')).not.toContain('tk-keyword')
  })

  it('only escapes plain text', () => {
    expect(highlight('<b>"quoted"</b>', 'text')).toBe('&lt;b&gt;"quoted"&lt;/b&gt;')
  })
})

describe('enhanceArticle', () => {
  it('anchors headings, labels code blocks and wraps tables', () => {
    const { html, headings } = enhanceArticle('<h2>What is SQL?</h2><pre><code>SELECT 1 &lt; 2;\n</code></pre><h2>What is SQL?</h2><h3>Main <code>x</code></h3><table><tr><td>a</td></tr></table>', 'sql')
    expect(headings).toEqual([
      { id: 'what-is-sql', text: 'What is SQL?', level: 2 },
      { id: 'what-is-sql-2', text: 'What is SQL?', level: 2 },
      { id: 'main-x', text: 'Main x', level: 3 },
    ])
    const root = document.createElement('div')
    root.innerHTML = html
    expect(root.querySelector('h3#main-x code')?.textContent).toBe('x')
    expect(root.querySelector('.nt-code .nt-code-lang')?.textContent).toBe('SQL')
    expect(root.querySelector('.nt-code pre')?.textContent).toBe('SELECT 1 < 2;')
    expect(root.querySelector('[data-copy-code]')).not.toBeNull()
    expect(root.querySelector('.nt-table > table')).not.toBeNull()
  })

  it('uses the language an authored code fence names, and detects the rest', () => {
    const { html } = enhanceArticle([
      `<pre><code class="language-javascript">import http from 'k6/http';\n</code></pre>`,
      '<pre><code class="language-yaml">services:\n  db: {}\n</code></pre>',
      '<pre><code>def f():\n    return 1\n</code></pre>',
    ].join(''), 'system-design')
    const labels = [...html.matchAll(/nt-code-lang">([^<]*)/g)].map(match => match[1])
    expect(labels).toEqual(['JavaScript', 'YAML', 'Python'])
  })

  it('promotes h3s that come before any h2, so the outline never skips a level', () => {
    const { headings } = enhanceArticle('<h3>Intro</h3><h2>Basics</h2><h3>Detail</h3>', 'python')
    expect(headings.map(heading => heading.level)).toEqual([2, 2, 3])
  })

  it('points old ?topic= links at note pages, or at the subject when the note was never published', () => {
    const html = '<a href="/notes/sql/?topic=joins#inner">a</a><a href="/notes/sql/?topic=missing">b</a><a href="/notes/dl/">c</a>'
    expect(rewriteNoteLinks(html, (_, topic) => topic === 'joins'))
      .toBe('<a href="/notes/sql/joins/#inner">a</a><a href="/notes/sql/">b</a><a href="/notes/dl/">c</a>')
  })
})

describe('note metadata', () => {
  it('keeps titles to 60 characters, dropping the end of the pattern before shortening a name', () => {
    expect(noteTitle('Loops in Python', 'Python')).toBe('Loops in Python – Python Notes with Examples | Coding Hubs')
    expect(noteTitle('IN', 'SQL')).toBe('IN – SQL Notes with Examples | Coding Hubs')
    expect(noteTitle('Multi-Head Attention', 'Generative AI')).toBe('Multi-Head Attention – Generative AI Notes | Coding Hubs')
    const long = noteTitle('Generative AI Engineer Roadmap 2026: How to Start a Career in GenAI and Beyond', 'Python')
    expect(long.length).toBeLessThanOrEqual(60)
    expect(long).toMatch(/… – Python Notes$/)
  })

  it('writes 140–160 character descriptions from the summary and opening paragraphs', () => {
    const summary = 'Learn how Python variables work and explore its core data types — int, float, str, bool, list, tuple, set and dict — with clear, practical examples.'
    expect(noteDescription(summary, '', 'Python')).toBe(summary)
    const extended = noteDescription('The IN operator.', '<p>It matches any value in a list.</p><p>Use it instead of many OR conditions &amp; keep queries short and readable for the next person.</p><p>Unused.</p>', 'SQL')
    expect(extended).toBe('The IN operator. It matches any value in a list. Use it instead of many OR conditions & keep queries short and readable for the next person.')
    const fallback = noteDescription('', '<p>Short.</p>', 'SQL')
    expect(fallback.length).toBeGreaterThanOrEqual(140)
    expect(fallback.length).toBeLessThanOrEqual(160)
    const capped = noteDescription('', `<p>${'word '.repeat(80)}</p>`, 'SQL')
    expect(capped.length).toBeLessThanOrEqual(160)
    expect(capped.endsWith('…')).toBe(true)
  })
})
