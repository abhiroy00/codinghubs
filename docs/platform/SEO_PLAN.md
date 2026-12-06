# Coding Hub platform — SEO plan (Phase 0)

SEO is part of every phase. A public page is not done until it meets the checklist below. The plan builds on what already runs on `codinghubs.in`: server-rendered and prerendered pages (`apps/*/ssr.py`, `frontend/scripts/prerender.mjs`), sitemaps, structured data, `SlugRedirect`, the editorial publication gate, `noindex` for app pages, the build validators (`validate-seo.mjs`, `seo-smoke.mjs`, `verify-indexing.mjs`) and the Search Console worker. No AI writing tools are used; titles, descriptions and alt text are written by people, with rule-based checks in the admin panel.

Good SEO improves eligibility and quality signals. It does not guarantee rankings, rich results or indexing.

## 1. What is indexed

| Indexed (public, substantive) | Not indexed |
| --- | --- |
| Home, course catalog and course detail pages | `/lms/`, dashboards, lesson pages behind enrollment |
| Free lessons and free preview videos | Paid video series and paid lessons |
| Practice problem statements and published editorials | Hidden tests, submissions, attempts, results |
| Interview question bank pages that pass the editorial gate | Thin or placeholder content (existing gate) |
| Public community threads in open topic boards | Course and batch boards, study groups |
| Job listings while open | Expired jobs (removed from sitemap, marked expired) |
| Project showcase and portfolios the student chose to publish | Profiles and portfolios that are not published |
| Blog, case studies, locations, career guides | Certificate verification, resume builder, login, checkout, admin |

Private pages send `noindex` and stay out of sitemaps. Server rendering never includes restricted content.

## 2. Page checklist (definition of done)

**Text**
- Unique title (about 50–60 characters) and meta description (about 120–155 characters), written for the page's main search intent.
- One `h1`, logical `h2`/`h3` order, descriptive link text, breadcrumb.
- Content is present in the server-rendered HTML, not only after JavaScript runs.
- Canonical URL; aliases point to the primary page. Slug changes create a 301 through `SlugRedirect`.
- Meets the editorial minimum before indexing; otherwise `noindex`.
- Internal links: course ↔ lessons ↔ practice problems ↔ interview questions ↔ jobs for the same skill.

**Images**
- Alt text is a required field in admin forms for informative images; decorative images use empty alt.
- Descriptive file names, WebP or AVIF with `srcset`, explicit `width` and `height`, lazy loading below the fold.
- Open Graph and Twitter images for every indexable page (existing course thumbnail generator extended to other types).
- Key images listed in the image sitemap.

**Video**
- Free and preview videos are published on YouTube as **Public** with a keyword-relevant title, description, chapters and captions. Paid series videos stay **Unlisted** and are never marked up.
- Each public video has its own page or section with a `VideoObject` (name, description, thumbnail, upload date, duration, embed URL), a visible transcript and chapter list, and an entry in the video sitemap.
- Course pages show a public trailer and the curriculum titles of paid videos, so they rank without exposing paid content.

**Technical**
- Correct structured data for the page type (table below), validated in CI.
- Sitemap entry with `lastmod` from the record's update time; removed pages return 404 or 410 or redirect.
- Core Web Vitals budgets checked by the existing measurement scripts on mobile.
- `hreflang` when Hindi pages are added later.

## 3. Structured data by page type

| Page | Schema.org types | Note |
| --- | --- | --- |
| Course catalog | `CollectionPage`, `ItemList`, `BreadcrumbList` | Exists, extend |
| Course detail | `Course`, `CourseInstance` (online or onsite, location, schedule), `Offer`, `FAQPage`, `BreadcrumbList` | `aggregateRating` only from real, verified-enrollment reviews (Phase 2) |
| Free lesson or preview | `LearningResource`, `VideoObject` | Exists for lessons, add video |
| Practice problem | `LearningResource`, `BreadcrumbList` | Statement, samples and editorial only |
| Interview question pages | `FAQPage` or `ItemList` of questions | Valid markup; Google shows FAQ rich results only for a few site types |
| Community thread | `DiscussionForumPosting`, or `QAPage` when the thread is a question with an accepted answer | Open boards only |
| Job listing | `JobPosting` with `validThrough`, location or remote, employment type | Remove or mark expired on time |
| Project showcase, portfolio | `CreativeWork`, `ProfilePage` | Opt-in only |
| Blog, case study | `BlogPosting`, `Article` | Exists |
| Locations | `EducationalOrganization`, `PostalAddress` | Exists |

## 4. Admin panel SEO tools (no AI)

Every content type that produces a public page gets an **SEO** panel in the admin panel:
- Fields: slug, title, meta description, Open Graph image, image alt texts, canonical override, `noindex` switch.
- Live search-result preview with length warnings, missing-alt warnings, duplicate title and description warnings across the site.
- Publication blocks on missing required fields for indexable pages.
- A site report: pages missing descriptions or alt text, thin pages, broken internal links, expiring jobs, sitemap counts.
- Search Console clicks and impressions per page from the existing worker, shown in admin analytics.

## 5. SEO work in each phase

| Phase | SEO deliverables |
| --- | --- |
| 1. Foundation | SEO fields and preview component in the admin panel; shared metadata and structured-data helpers; CI check that new public routes have title, description, canonical and schema |
| 2. Core LMS | Course detail upgrade (`CourseInstance`, `Offer`, real review ratings), public trailers and free previews with `VideoObject`, video sitemap, image alt enforcement for courses and lessons |
| 3. Assessment | Public topic pages for question banks only where content passes the gate; tests and results stay private |
| 4. Practice and projects | Server-rendered problem pages, topic and company collections, editorials, practice sitemap, opt-in project showcase |
| 5. Community | Server-rendered open threads with `DiscussionForumPosting` or `QAPage`, moderation before indexing, `noindex` for low-value threads |
| 6. Career | `JobPosting` with expiry handling, career guides and roadmaps as articles, interview question pages, company pages |
| 7. Business | Search Console report in analytics; location pages for partner campuses where approved |
| 8. Quality | Full crawl of the staging build, structured-data validation, Core Web Vitals pass, redirect and 404 audit |
