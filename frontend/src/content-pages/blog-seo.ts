import { LOGO_URL, SITE_ID } from '../seo/site'
import { SITE_URL } from '../locations/registry'
import type { Seo } from './api'

/** Canonical-style list URL: no empty parameters and no `page=1`, matching the server-rendered links and canonicals. */
export function listHref({ category, q, page = 1 }: { category: string; q: string; page?: number }) {
  const next = new URLSearchParams()
  if (category) next.set('category', category)
  if (q) next.set('q', q)
  if (page > 1) next.set('page', String(page))
  const query = next.toString()
  return query ? `/blog?${query}` : '/blog'
}

/** Mirrors listing_seo() in backend/apps/content/ssr.py so in-app filter and page changes keep the head consistent. */
export function listSeo(category: string, topic: string, q: string, page: number): Seo {
  const suffix = page > 1 ? `, page ${page}` : ''
  const title = topic ? `${topic} Articles${suffix} | Coding Hubs Blog` : `AI & Coding Blog${suffix} | Coding Hubs School of AI`
  const description = topic
    ? `${topic} guides, tutorials and career advice from Coding Hubs School of AI, Delhi.`
    : 'Guides, tutorials and career advice on AI, programming and data from the team at Coding Hubs School of AI, Delhi.'
  // Filter/search views consolidate on the main blog; unfiltered pagination remains self-canonical.
  const canonical = SITE_URL + listHref({ category: '', q: '', page: category || q ? 1 : page })
  return {
    title,
    description,
    canonical,
    robots: 'index, follow, max-image-preview:large',
    og: { type: 'website', title, description, image: LOGO_URL, url: canonical },
    json_ld: {
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'CollectionPage', '@id': `${canonical}#webpage`, url: canonical, name: title, description, inLanguage: 'en-IN', isPartOf: { '@id': SITE_ID } }],
    },
  }
}
