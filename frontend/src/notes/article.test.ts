import { describe, expect, it } from 'vitest'
import { detectLanguage, enhanceArticle, highlight } from './article'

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
    const { html, headings } = enhanceArticle('<h2>What is SQL?</h2><pre><code>SELECT 1;\n</code></pre><h2>What is SQL?</h2><h3>Main</h3><table><tr><td>a</td></tr></table>', 'sql')
    expect(headings).toEqual([
      { id: 'what-is-sql', text: 'What is SQL?', level: 2 },
      { id: 'what-is-sql-2', text: 'What is SQL?', level: 2 },
      { id: 'main-2', text: 'Main', level: 3 },
    ])
    const root = document.createElement('div')
    root.innerHTML = html
    expect(root.querySelector('.nt-code .nt-code-lang')?.textContent).toBe('SQL')
    expect(root.querySelector('.nt-code pre')?.textContent).toBe('SELECT 1;')
    expect(root.querySelector('[data-copy-code]')).not.toBeNull()
    expect(root.querySelector('.nt-table > table')).not.toBeNull()
  })
})
