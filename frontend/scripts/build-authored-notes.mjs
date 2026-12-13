// Builds notebooks written in-house (notes-authored/<subject>/) into the same shape as imported notes:
// public/notes-content/<subject>/<topic>.json for each note and src/notes/authored.json for the catalog.
//   node scripts/build-authored-notes.mjs          write the output
//   node scripts/build-authored-notes.mjs --check  fail if the committed output is out of date
//
// A notebook folder holds notebook.json ({ slug, title, description, icon, modules: [{ title, topics: [slug] }] }) and one
// Markdown file per topic, <topic>.md, starting with front matter (title, description). The Markdown subset is: ## to
// #### headings, paragraphs, **bold**, *italic*, `code`, [links](/path), - and 1. lists, ``` fences, | tables |, > quotes
// and --- rules. All text is escaped; only tags allowed by validate-notes are produced.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const source = path.join(root, 'notes-authored')
const check = process.argv.includes('--check')
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(text) {
  const codes = []
  let html = escape(text).replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`)
  html = html
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      if (!/^(\/|https:\/\/)/.test(href)) throw new Error('Only site-relative or https links are allowed: ' + href)
      return /^https:/.test(href) ? `<a href="${href}" rel="noopener noreferrer" target="_blank">${label}</a>` : `<a href="${href}">${label}</a>`
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
  return html.replace(/\u0000(\d+)\u0000/g, (_, index) => `<code>${codes[Number(index)]}</code>`)
}

export function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const out = []
  let paragraph = []
  const flush = () => { if (paragraph.length) { out.push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = [] } }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^```/.test(line)) {
      flush()
      const language = line.slice(3).trim().toLowerCase()
      if (language && !/^[a-z0-9+-]+$/.test(language)) throw new Error('Unsupported code fence language: ' + language)
      const code = []
      while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i])
      out.push(`<pre><code${language ? ` class="language-${language}"` : ''}>${escape(code.join('\n'))}\n</code></pre>`)
    } else if (/^#{2,4} /.test(line)) {
      flush()
      const level = line.match(/^#+/)[0].length
      out.push(`<h${level}>${inline(line.slice(level + 1).trim())}</h${level}>`)
    } else if (/^\s*([-*]|\d+\.) /.test(line)) {
      flush()
      const ordered = /^\s*\d+\. /.test(line)
      const items = []
      while (i < lines.length && /^\s*([-*]|\d+\.) /.test(lines[i])) {
        let item = lines[i].replace(/^\s*([-*]|\d+\.) /, '')
        while (i + 1 < lines.length && /^ {2,}\S/.test(lines[i + 1]) && !/^\s*([-*]|\d+\.) /.test(lines[i + 1])) item += ' ' + lines[++i].trim()
        items.push(`<li>${inline(item)}</li>`)
        i++
      }
      i--
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`)
    } else if (/^\|/.test(line)) {
      flush()
      const rows = []
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++])
      i--
      const cells = row => row.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim())
      const [head, , ...body] = rows
      out.push(`<table><thead><tr>${cells(head).map(cell => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>${body.map(row => `<tr>${cells(row).map(cell => `<td>${inline(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`)
    } else if (/^> ?/.test(line)) {
      flush()
      const quote = []
      while (i < lines.length && /^> ?/.test(lines[i])) quote.push(lines[i++].replace(/^> ?/, ''))
      i--
      out.push(`<blockquote>${quote.join('\n').split(/\n\s*\n/).map(part => `<p>${inline(part.replace(/\n/g, ' '))}</p>`).join('')}</blockquote>`)
    } else if (/^---\s*$/.test(line)) {
      flush()
      out.push('<hr>')
    } else if (!line.trim()) flush()
    else paragraph.push(line.trim())
  }
  flush()
  return out.join('\n')
}

function frontMatter(text, file) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (!match) throw new Error('Missing front matter: ' + file)
  const data = Object.fromEntries(match[1].split('\n').filter(Boolean).map(line => {
    const at = line.indexOf(':')
    return [line.slice(0, at).trim(), line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, '$2')]
  }))
  if (!data.title || !data.description) throw new Error('Front matter needs title and description: ' + file)
  return { data, body: text.slice(match[0].length) }
}

const plainWords = html => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').split(/\s+/).filter(Boolean).length
const catalog = []
const files = new Map()
for (const folder of existsSync(source) ? readdirSync(source).sort() : []) {
  const dir = path.join(source, folder)
  const notebook = JSON.parse(readFileSync(path.join(dir, 'notebook.json'), 'utf8'))
  if (notebook.slug !== folder) throw new Error(`notebook.json slug must match its folder: ${folder}`)
  const topics = []
  const sections = []
  for (const module of notebook.modules) {
    const written = module.topics.filter(slug => existsSync(path.join(dir, `${slug}.md`)))
    if (!written.length) continue
    sections.push({ title: module.title, count: written.length })
    for (const slug of written) {
      if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Unsafe topic slug: ' + slug)
      const { data, body } = frontMatter(readFileSync(path.join(dir, `${slug}.md`), 'utf8').replace(/\r\n/g, '\n'), slug)
      const html = markdownToHtml(body.trim())
      const wordCount = plainWords(html)
      topics.push({ slug, title: data.title, description: data.description, wordCount })
      files.set(path.join(root, 'public', 'notes-content', folder, `${slug}.json`), JSON.stringify({ slug, title: data.title, description: data.description, subject: folder, html, wordCount }) + '\n')
    }
  }
  catalog.push({ slug: notebook.slug, title: notebook.title, description: notebook.description, icon: notebook.icon ?? '', topics, sections })
}
files.set(path.join(root, 'src', 'notes', 'authored.json'), JSON.stringify(catalog, null, 2) + '\n')

const stale = [...files].filter(([file, text]) => !existsSync(file) || readFileSync(file, 'utf8') !== text).map(([file]) => path.relative(root, file))
if (check) {
  if (stale.length) { console.error(`Authored notes are out of date (${stale.length} file(s), e.g. ${stale[0]}). Run: npm run notes:build`); process.exit(1) }
  console.log(`PASS: authored notes are up to date (${catalog.reduce((total, book) => total + book.topics.length, 0)} notes).`)
} else {
  for (const [file, text] of files) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, text) }
  for (const book of catalog) console.log(`${book.slug}: ${book.topics.length} notes in ${book.sections.length} chapters, ${book.topics.reduce((total, topic) => total + topic.wordCount, 0).toLocaleString('en-IN')} words`)
}
