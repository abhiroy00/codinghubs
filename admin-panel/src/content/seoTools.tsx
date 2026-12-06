import { wordCount } from './types'

const plain = (html: string) => new DOMParser().parseFromString(html || '', 'text/html').body.textContent ?? ''

export function Counter({ value, min, max }: { value: string; min: number; max: number }) {
  const n = value.length
  const tone = n === 0 ? 'idle' : n > max ? 'bad' : n < min ? 'warn' : 'ok'
  return (
    <span className={`ad-count ${tone}`} aria-live="polite">
      {n}/{max}
    </span>
  )
}

export function SerpPreview({ title, url, description }: { title: string; url: string; description: string }) {
  return (
    <div className="ad-serp" aria-label="Search result preview">
      <p className="ad-serp-url">{url}</p>
      <p className="ad-serp-title">{title.slice(0, 70) || 'Page title'}</p>
      <p className="ad-serp-desc">{description.slice(0, 170) || 'Meta description appears here.'}</p>
    </div>
  )
}

export interface Check {
  label: string
  ok: boolean
  hint?: string
}

export function blogChecks(f: { title: string; slug: string; seo_title: string; meta_description: string; focus_keyword: string; excerpt: string; content: string; featured_image: string; featured_image_alt: string }): Check[] {
  const kw = f.focus_keyword.trim().toLowerCase()
  const html = f.content || ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const firstPara = (doc.querySelector('p')?.textContent ?? '').toLowerCase()
  const links = [...doc.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? '')
  const internal = links.some((h) => h.startsWith('/') || h.includes('codinghubs.in'))
  const external = links.some((h) => /^https?:\/\//.test(h) && !h.includes('codinghubs.in'))
  const title = (f.seo_title || f.title).toLowerCase()
  const checks: Check[] = [
    { label: 'Title is set', ok: !!f.title.trim() },
    { label: 'SEO title is 30–60 characters', ok: (f.seo_title || f.title).length >= 30 && (f.seo_title || f.title).length <= 60, hint: 'Leave it blank to use the title plus the site name.' },
    { label: 'Meta description is 70–160 characters', ok: f.meta_description.length >= 70 && f.meta_description.length <= 160 },
    { label: 'Excerpt is written', ok: f.excerpt.trim().length >= 40 },
    { label: 'Focus keyword chosen', ok: !!kw, hint: 'Write for the reader first; the keyword should fit naturally.' },
    { label: 'Keyword is in the title', ok: !!kw && title.includes(kw) },
    { label: 'Keyword is in the URL slug', ok: !!kw && f.slug.includes(kw.replace(/\s+/g, '-')) },
    { label: 'Keyword is in the meta description', ok: !!kw && f.meta_description.toLowerCase().includes(kw) },
    { label: 'Keyword appears in the first paragraph', ok: !!kw && firstPara.includes(kw) },
    { label: 'Uses H2 sections (and one H1 only: the title)', ok: doc.querySelectorAll('h2').length >= 2 && doc.querySelectorAll('h1').length === 0 },
    { label: 'At least 300 words', ok: wordCount(html) >= 300 },
    { label: 'Links to another page on this site', ok: internal },
    { label: 'Links to an outside source (optional)', ok: external },
    { label: 'Featured image has alt text', ok: !!f.featured_image && !!f.featured_image_alt.trim() },
  ]
  return checks
}

export function Checklist({ checks }: { checks: Check[] }) {
  const done = checks.filter((c) => c.ok).length
  return (
    <div className="ad-checks">
      <p>
        <strong>
          {done} of {checks.length}
        </strong>{' '}
        checks passed. These are guides, not rules.
      </p>
      <ul>
        {checks.map((c) => (
          <li key={c.label} className={c.ok ? 'ok' : ''}>
            <span aria-hidden="true">{c.ok ? '✓' : '○'}</span>
            <span className="sr-only">{c.ok ? 'Passed: ' : 'Not yet: '}</span>
            {c.label}
            {!c.ok && c.hint && <small> {c.hint}</small>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Rule-based checks shared by pages that only have a title and a description (courses, lessons). */
export function pageChecks({ title, description, ownTitle, ownDescription }: { title: string; description: string; ownTitle: boolean; ownDescription: boolean }): Check[] {
  return [
    { label: 'Search title is 30–60 characters', ok: title.length >= 30 && title.length <= 60 },
    { label: 'Description is 70–160 characters', ok: description.length >= 70 && description.length <= 160 },
    { label: 'Title and description say different things', ok: !!description && title.trim().toLowerCase() !== description.trim().toLowerCase() },
    { label: 'Search title written for this page', ok: ownTitle, hint: 'An automatic title is used until you write one.' },
    { label: 'Description written for this page', ok: ownDescription, hint: 'An automatic description is used until you write one.' },
  ]
}

/**
 * Search result preview and checks for a page, using what the live page will actually show:
 * the staff-written value, or the automatic fallback when the field is empty.
 */
export function PageSeo({ url, title, description, fallbackTitle, fallbackDescription }: {
  url: string; title: string; description: string; fallbackTitle: string; fallbackDescription: string
}) {
  const shownTitle = title.trim() || fallbackTitle
  const shownDescription = description.trim() || fallbackDescription
  return (
    <div className="ad-page-seo">
      <SerpPreview title={shownTitle} url={url} description={shownDescription} />
      <Checklist checks={pageChecks({ title: shownTitle, description: shownDescription, ownTitle: !!title.trim(), ownDescription: !!description.trim() })} />
    </div>
  )
}

export { plain }
