// Pre-deploy sitemap check. Reads the sitemap index from a running site and fetches every listed URL, failing when any
// URL redirects, is not 200, is excluded from indexing (robots meta or X-Robots-Tag), has a canonical other than itself,
// appears in two sitemaps, is not in its final https://codinghubs.in form, or carries a lastmod that is not a date.
//
//   node scripts/validate-sitemaps.mjs                         # production
//   node scripts/validate-sitemaps.mjs http://127.0.0.1:4173   # a local or staging build (URLs are fetched there)
//   node scripts/validate-sitemaps.mjs <origin> --only sitemap.xml,sitemap-notes.xml --report out.json
//
// Sitemap URLs always name https://codinghubs.in; with another origin they are fetched from that origin instead, and the
// canonical is still compared with the production URL. Exits 1 when anything fails.
import { writeFileSync } from 'node:fs'
import { excludesIndexing, inspectSeoHtml } from './seo-html.mjs'

const SITE = 'https://codinghubs.in'
const args = process.argv.slice(2)
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const base = (args.find(arg => /^https?:\/\//.test(arg)) ?? SITE).replace(/\/$/, '')
const only = option('--only')?.split(',').map(name => name.trim())
const reportFile = option('--report')
const CONCURRENCY = 8

async function fetchPage(url, attempt = 1) {
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'CodingHubs-sitemap-check/1.0' } })
    return { status: response.status, location: response.headers.get('location'), xRobotsTag: response.headers.get('x-robots-tag') ?? '', body: await response.text() }
  } catch (error) {
    if (attempt < 2) return fetchPage(url, attempt + 1)
    return { status: 0, error: error.message }
  }
}

const locate = loc => base === SITE ? loc : base + loc.slice(SITE.length)
const problems = []
const fail = (url, issue) => problems.push({ url, issue })

const index = await fetchPage(`${base}/sitemap-index.xml`)
if (index.status !== 200) { console.error(`sitemap-index.xml returned ${index.status}`); process.exit(1) }
const children = [...index.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  .filter(child => !only || only.includes(child.split('/').pop()))

const owner = new Map()
const entries = []
const summary = {}
for (const child of children) {
  const name = child.split('/').pop()
  const sitemap = await fetchPage(locate(child))
  if (sitemap.status !== 200) { fail(child, `sitemap returned ${sitemap.status || sitemap.error}`); continue }
  const rows = [...sitemap.body.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map(match => ({ loc: match[1], lastmod: match[2] }))
  summary[name] = { urls: rows.length, problems: 0 }
  for (const row of rows) {
    if (owner.has(row.loc)) fail(row.loc, `listed in both ${owner.get(row.loc)} and ${name}`)
    else owner.set(row.loc, name)
    const url = new URL(row.loc)
    if (url.origin !== SITE || url.search || url.hash) fail(row.loc, 'not in final form (https://codinghubs.in, no query or fragment)')
    if (row.lastmod && !/^\d{4}-\d{2}-\d{2}$/.test(row.lastmod)) fail(row.loc, `lastmod "${row.lastmod}" is not a YYYY-MM-DD date`)
    entries.push({ ...row, sitemap: name })
  }
}

let done = 0
async function check(entry) {
  const page = await fetchPage(locate(entry.loc))
  const before = problems.length
  if (page.status === 0) fail(entry.loc, `request failed: ${page.error}`)
  else if (page.status >= 300 && page.status < 400) fail(entry.loc, `redirects (${page.status}) to ${page.location}`)
  else if (page.status !== 200) fail(entry.loc, `returns ${page.status}`)
  else {
    const seo = inspectSeoHtml(page.body)
    if (seo.noindex) fail(entry.loc, 'robots meta excludes indexing')
    if (excludesIndexing(page.xRobotsTag)) fail(entry.loc, `X-Robots-Tag: ${page.xRobotsTag}`)
    if (seo.canonicals.length !== 1) fail(entry.loc, `${seo.canonicals.length} canonical tags`)
    else if (seo.canonicals[0] !== entry.loc) fail(entry.loc, `canonical is ${seo.canonicals[0]}`)
  }
  if (problems.length > before) summary[entry.sitemap].problems += problems.length - before
  if (++done % 250 === 0) console.log(`  checked ${done}/${entries.length}`)
}
const queue = [...entries]
await Promise.all(Array.from({ length: CONCURRENCY }, async () => { while (queue.length) await check(queue.shift()) }))

console.log(`\nSitemaps from ${base}/sitemap-index.xml`)
for (const [name, row] of Object.entries(summary)) console.log(`  ${name.padEnd(24)} ${String(row.urls).padStart(5)} URLs  ${row.problems ? `${row.problems} problem(s)` : 'ok'}`)
if (reportFile) writeFileSync(reportFile, JSON.stringify({ base, checkedAt: new Date().toISOString(), summary, problems }, null, 2) + '\n')
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`)
  for (const { url, issue } of problems.slice(0, 50)) console.log(`  ${url}  —  ${issue}`)
  if (problems.length > 50) console.log(`  … and ${problems.length - 50} more${reportFile ? ` (see ${reportFile})` : ''}`)
  process.exit(1)
}
console.log(`\nAll ${entries.length} sitemap URLs return 200 directly, are indexable and self-canonical, and appear once.`)
