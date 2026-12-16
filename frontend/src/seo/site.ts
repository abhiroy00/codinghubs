import { INSTITUTE } from '../pages/free-session/data'
import { PROGRAMS, type Program } from '../pages/free-session/programs'
import { HEAD_OFFICE, SITE_URL } from '../locations/registry'
import type { Seo } from '../content-pages/api'
import { getRobotsDirective } from './robots'

export const LOGO_URL = `${SITE_URL}/assets/coding-hubs-school-of-ai-logo.jpeg`
export const ORG_ID = `${SITE_URL}/#organization`
export const SITE_ID = `${SITE_URL}/#website`

export interface PageMeta {
  ogType?: 'website' | 'article'
  /** Route path as served (no trailing slash for html-file routes, trailing slash for directory routes). */
  path: string
  title: string
  description: string
  /** Absolute image URL for Open Graph / Twitter. */
  image: string
  indexable: boolean
  jsonLd?: unknown
}

/** Use the same metadata for build-time HTML and browser navigation. */
export function pageSeo(meta: PageMeta): Seo {
  const canonical = meta.indexable ? `${SITE_URL}${meta.path}` : ''
  return {
    title: meta.title, description: meta.description, canonical,
    // `indexable` is the editorial decision for a static page (e.g. the FAQ awaits business review).
    robots: getRobotsDirective({ kind: 'content', status: meta.indexable ? 'COMPLETE' : 'THIN' }),
    og: { type: meta.ogType ?? 'website', title: meta.title, description: meta.description, image: meta.image, url: canonical },
    json_ld: meta.jsonLd ?? null,
  }
}

/** Organization node. Only verified facts: one head office, the contact details published on the site, real social profiles. */
export function organizationNode() {
  return {
    '@type': 'EducationalOrganization',
    '@id': ORG_ID,
    name: INSTITUTE.name,
    url: `${SITE_URL}/`,
    logo: LOGO_URL,
    email: INSTITUTE.email,
    telephone: INSTITUTE.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: HEAD_OFFICE.street,
      addressLocality: HEAD_OFFICE.locality,
      addressRegion: 'Delhi',
      postalCode: HEAD_OFFICE.postalCode,
      addressCountry: HEAD_OFFICE.country,
    },
    sameAs: Object.values(INSTITUTE.social),
  }
}

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/')
const imageUrl = (p: string) => `${SITE_URL}${encodePath(p)}`

export const HOME_META: PageMeta = {
  path: '/',
  title: 'AI Institute in Delhi | Free AI Demo Class | Coding Hubs',
  description:
    'AI training institute in Netaji Subhash Place, Delhi. Join a free 2-hour live online demo of AI, development, data and design courses at Coding Hubs.',
  image: LOGO_URL,
  indexable: true,
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(),
      { '@type': 'WebSite', '@id': SITE_ID, url: `${SITE_URL}/`, name: INSTITUTE.name, inLanguage: 'en-IN', publisher: { '@id': ORG_ID } },
    ],
  },
}

const PROGRAM_DESCRIPTIONS: Record<string, string> = {
  'vibe-coding-with-ai':
    'Build real working apps by pairing with AI coding assistants. See the 15-day, day-by-day plan of this live online program at Coding Hubs School of AI.',
  'data-analytics-with-ai':
    'Go from spreadsheets to real analysis with Python, SQL, dashboards and AI. See the 15-day live online plan at Coding Hubs School of AI.',
  'ai-for-all':
    'Practical AI skills for students, professionals and business owners, no coding needed. See the 15-day live online plan at Coding Hubs School of AI.',
}

export function programMeta(p: Program): PageMeta {
  const url = `${SITE_URL}/program/${p.slug}`
  return {
    path: `/program/${p.slug}`,
    title: `${p.title}: 15-Day Program | Coding Hubs School of AI`,
    description: PROGRAM_DESCRIPTIONS[p.slug] ?? p.tagline,
    image: imageUrl(p.image),
    indexable: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationNode(),
        {
          '@type': 'Course',
          '@id': `${url}#course`,
          name: p.title,
          description: p.tagline,
          url,
          inLanguage: 'en-IN',
          provider: { '@id': ORG_ID },
          hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', courseWorkload: 'P15D' },
        },
      ],
    },
  }
}

export const POLICIES_META: PageMeta = {
  path: '/policies',
  title: 'Privacy, Terms & Rescheduling Policy | Coding Hubs School of AI',
  description: 'Read the privacy policy, terms and conditions, cookie notice and rescheduling policy of Coding Hubs School of AI.',
  image: LOGO_URL,
  indexable: true,
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [organizationNode()],
  },
}

export const TUTOR_META: PageMeta = {
  path: '/book-a-tutor/',
  title: 'Book an Online Tutor | Coding Hubs School of AI',
  description: 'Explore tutor profiles and request a one-to-one online session in Python, AI, data science or software development with Coding Hubs School of AI.',
  image: LOGO_URL,
  indexable: true,
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [organizationNode()],
  },
}

export const JOBS_META: PageMeta = {
  path: '/latest-jobs/',
  title: 'Latest Jobs | Coding Hubs School of AI',
  description: 'Explore the latest job openings in AI, data science and software development, with location, work mode, experience and how to apply.',
  image: LOGO_URL,
  indexable: true,
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [organizationNode()],
  },
}

/** Certificate questions, shown on /certificates/ and repeated as FAQPage data for search and AI answers. */
export const CERTIFICATES_FAQ = [
  { q: 'How do I get my Coding Hubs certificate?', a: 'Sign in at codinghubs.in/certificates/, fill in the short application with your name, course and completion date, and submit it. Our academic team reviews it, and once approved the certificate appears in the same page for download.' },
  { q: 'How long does approval take?', a: 'Applications are reviewed by our academic team in the order they arrive. You can follow the status on the Certificates page; if anything needs confirming, the team may call the number you gave.' },
  { q: 'How can an employer verify a certificate?', a: 'Scan the QR code on the certificate or enter its ID (CH-XXXX-XXXX-XXXX) at codinghubs.in/certificates/verify/. The result shows whether it is valid, revoked or replaced, with the course, dates and the holder\'s initials only.' },
  { q: 'I lost my certificate or its ID. What should I do?', a: 'Sign in with the account you applied from: every issued certificate is listed under Download with its ID, and you can download the PDF again at any time. If you applied without an account or cannot sign in, contact us with your name, course and batch.' },
  { q: 'The name or course on my certificate is wrong. Can it be corrected?', a: 'Yes. Contact us with the certificate ID and the correction. A corrected certificate is reissued with a new ID, and the old ID then shows as replaced when verified.' },
  { q: 'Is the online roadmap certificate the same as the course certificate?', a: 'No. Finishing a free 30-day online roadmap earns an automatic roadmap certificate. The course certificate described here is for learners who completed a Coding Hubs classroom or live online course and is issued only after review.' },
] as const

export const CERTIFICATES_META: PageMeta = {
  path: '/certificates/', title: 'Certificates: Apply, Download & Verify | Coding Hubs',
  description: 'Apply for your Coding Hubs School of AI course certificate, download the PDF, or verify a certificate ID. Every certificate has a unique ID and QR code.',
  image: LOGO_URL, indexable: true,
  jsonLd: { '@context': 'https://schema.org', '@graph': [
    organizationNode(),
    { '@type': 'WebPage', '@id': `${SITE_URL}/certificates/#webpage`, url: `${SITE_URL}/certificates/`, name: 'Coding Hubs certificates: apply, download and verify',
      isPartOf: { '@id': SITE_ID }, about: { '@id': ORG_ID }, inLanguage: 'en-IN' },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Certificates', item: `${SITE_URL}/certificates/` },
    ] },
    { '@type': 'FAQPage', mainEntity: CERTIFICATES_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ] },
}

/** Verification results are per-certificate and private in spirit: never indexed, never in the sitemap. */
export const CERTIFICATE_VERIFY_META: PageMeta = {
  path: '/certificates/verify/', title: 'Verify a Certificate | Coding Hubs',
  description: 'Check whether a Coding Hubs School of AI certificate ID is valid.',
  image: LOGO_URL, indexable: false,
}

export const STUDIO_META: PageMeta = {
  path: '/interview-studio', title: 'Interview Studio | Coding Hubs',
  description: 'Think clearly. Code confidently. Interview better. Original coding practice, AI mock interviews and design workspaces from Coding Hubs.',
  image: LOGO_URL, indexable: true,
  jsonLd: { '@context': 'https://schema.org', '@graph': [organizationNode(), {
    '@type': 'LearningResource', name: 'Coding Hubs Interview Studio',
    url: `${SITE_URL}/interview-studio`, description: 'Original coding practice, AI mock interviews and design workspaces.',
    inLanguage: 'en-IN', provider: { '@id': ORG_ID },
  }] },
}

/** Served with HTTP 410 for the retired online store (nginx.conf): removed for good, no replacement. */
export const GONE_META: PageMeta = {
  path: '/410',
  title: 'Page removed | Coding Hubs School of AI',
  description: 'This page has been permanently removed. The Coding Hubs online store has closed; explore our courses instead.',
  image: LOGO_URL,
  indexable: false,
}

export const NOT_FOUND_META: PageMeta = {
  path: '/404',
  title: 'Page not found | Coding Hubs School of AI',
  description: 'This page does not exist. Go back to the Coding Hubs School of AI home page or browse AI course locations.',
  image: LOGO_URL,
  indexable: false,
}


export const PROGRAM_METAS = PROGRAMS.map(programMeta)
