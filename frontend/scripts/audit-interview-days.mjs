// Audits every interview /days/ page in the built sitemap: how much of its lesson text is its own, how close it is to
// the other days of its course and to the course's articles, and whether its title/H1/description are specific.
// Run after a build: `node scripts/audit-interview-days.mjs [out.csv]`. It reads dist/ only and changes nothing.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const out = process.argv[2] ?? path.join(root, '..', 'docs', 'seo', 'interview-days-audit.csv')
const SITE = 'https://codinghubs.in'
const MIN_UNIQUE_WORDS = 600
const ARTICLE_DUPLICATE = 0.5

const decode = text => text.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
const plain = html => decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

function read(urlPath) {
  const html = readFileSync(path.join(dist, urlPath, 'index.html'), 'utf8')
  // Lesson content only: the study sections, without the header, tabs, day links and footer.
  const lesson = [...html.matchAll(/<section class="genai-section"[\s\S]*?<\/section>/g)].map(match => plain(match[0])).join(' ')
  const words = lesson.toLowerCase().match(/[a-z0-9][a-z0-9'+#.-]*/g) ?? []
  const shingles = new Set()
  for (let i = 0; i + 5 <= words.length; i++) shingles.add(words.slice(i, i + 5).join(' '))
  return {
    path: urlPath,
    title: decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
    h1: plain(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? ''),
    description: decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''),
    canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '',
    words, shingles,
  }
}

const jaccard = (a, b) => {
  if (!a.size || !b.size) return 0
  let shared = 0
  for (const item of a) if (b.has(item)) shared++
  return shared / (a.size + b.size - shared)
}

const sitemap = readFileSync(path.join(dist, 'sitemap-interview.xml'), 'utf8')
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].slice(SITE.length))
const parse = urlPath => urlPath.match(/^\/interview\/([^/]+)\/levels\/(\d+)\/(days|articles)\/([^/]+)\/$/)
const byCourse = new Map()
for (const urlPath of paths) {
  const [, course, level, kind, slug] = parse(urlPath) ?? []
  if (!course) continue
  const entry = { ...read(urlPath), course, level: Number(level), kind, slug }
  if (!byCourse.has(course)) byCourse.set(course, { days: [], articles: [] })
  byCourse.get(course)[kind].push(entry)
}

const csv = (value) => `"${String(value).replace(/"/g, '""')}"`
const rows = [['url', 'course', 'level', 'day', 'words', 'unique_words', 'unique_share', 'most_similar_day', 'day_similarity', 'closest_article', 'article_similarity',
  'title', 'title_names_topic', 'h1', 'description_length', 'canonical_is_self', 'suggested'].join(',')]
const totals = { keep: 0, noindex: 0, canonical: 0 }

for (const [course, { days, articles }] of byCourse) {
  // How many other days of the course contain each 5-word run: a run seen elsewhere is shared, not unique.
  const seen = new Map()
  for (const day of days) for (const shingle of day.shingles) seen.set(shingle, (seen.get(shingle) ?? 0) + 1)
  for (const day of days) {
    const own = [...day.shingles].filter(shingle => seen.get(shingle) === 1).length
    const uniqueShare = day.shingles.size ? own / day.shingles.size : 0
    const uniqueWords = Math.round(day.words.length * uniqueShare)
    let closestDay = { path: '', score: 0 }
    for (const other of days) if (other !== day) {
      const score = jaccard(day.shingles, other.shingles)
      if (score > closestDay.score) closestDay = { path: other.path, score }
    }
    let closestArticle = { path: '', score: 0 }
    for (const article of articles) {
      const score = jaccard(day.shingles, article.shingles)
      if (score > closestArticle.score) closestArticle = { path: article.path, score }
    }
    // The title should carry the day's topic (its H1 after "Day N:"), not only "Day N Study Guide".
    const topic = day.h1.replace(/^Day \d+:\s*/i, '').toLowerCase()
    const titleNamesTopic = topic.length > 3 && day.title.toLowerCase().includes(topic.slice(0, 24))
    const suggested = closestArticle.score >= ARTICLE_DUPLICATE ? 'canonical-to-article'
      : uniqueWords >= MIN_UNIQUE_WORDS ? 'keep' : 'noindex-and-remove-from-sitemap'
    totals[suggested === 'keep' ? 'keep' : suggested === 'canonical-to-article' ? 'canonical' : 'noindex']++
    rows.push([day.path, course, day.level, day.slug, day.words.length, uniqueWords, uniqueShare.toFixed(2), closestDay.path, closestDay.score.toFixed(2),
      closestArticle.path, closestArticle.score.toFixed(2), csv(day.title), titleNamesTopic, csv(day.h1), day.description.length,
      day.canonical === SITE + day.path, suggested].join(','))
  }
}

writeFileSync(out, rows.join('\n') + '\n')
console.log(`Audited ${rows.length - 1} /days/ pages in ${byCourse.size} courses → ${path.relative(process.cwd(), out)}`)
console.log(`Suggested: keep ${totals.keep}, noindex ${totals.noindex}, canonical to article ${totals.canonical} (rule: ≥${MIN_UNIQUE_WORDS} unique words; article overlap ≥${ARTICLE_DUPLICATE})`)
