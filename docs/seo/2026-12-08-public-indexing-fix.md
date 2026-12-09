# Public indexing correction — 8 December 2026

## Diagnosis reported before implementation

Live read-only requests on 8 December confirmed:

| URL | Status | HTML robots | X-Robots-Tag | Canonical |
| --- | --- | --- | --- | --- |
| `/interview/ethical-hacker-ceh-v13/` | 200 | `noindex, follow` | absent | self |
| `/` | 200 | `index, follow, max-image-preview:large` | absent | self |
| `/courses/ethical-hacker-ceh-v13/` | 200 | index/follow | absent | self |
| `/blog` | 200 | index/follow | absent | self |
| `/blog?category=python` | 200 | `noindex, follow` | `noindex, follow` | absent |

The affected interview page is excluded by its generated HTML, not a global production header. Before editing, the following file/line findings and Git evidence were shared in chat. These line numbers describe the original files.

| Source before change | Mechanism and history |
| --- | --- |
| `frontend/src/seo/learning.ts:28–32` | Hubs without enough complete lessons get a non-COMPLETE status. The original three-lesson indexing threshold was introduced in `02cc554`, **11 November 2026**. This supports the reported mid-November timing, but does not prove a particular production deployment or Google's last crawl. |
| `frontend/src/seo/robots.ts:93–95` | Shared default indexes only COMPLETE content. Added in `45659c3` and wired into public pages by `37f7886`, **23 November**. |
| `frontend/src/learning/course-roadmap-seo.ts:21–22` | Aliases, empty levels and existing study briefs receive noindex based on completeness. |
| `frontend/src/learning/genai-seo.ts:25–27` | Article/overview/day completeness controls robots. |
| `frontend/nginx.conf:6–9` and its `add_header` consumers | A global query map adds noindex for category, search and other filters. Added in `37eeed5`, **1 December**. |
| `backend/apps/content/ssr.py:198` | Blog categories are explicitly excluded in SSR; `head_tags()` then omits their canonical. The category exclusion was added in `37eeed5`, **1 December**. |
| `frontend/src/content-pages/BlogList.tsx:31–36` | Client metadata independently excludes search/empty results and uses category query canonicals. This disagreed with the SSR category policy. |
| `frontend/index.html:38` | Private SPA shell intentionally noindex since `6ae9c4a`, **26 October**. Public prerendering removes this tag and supplies page metadata; changing this default would risk indexing account pages. |

Repository-wide searches covered robots meta/Googlebot directives, SEO helpers, Next metadata, HTTP headers, middleware, deployment workflows, Docker and Nginx configuration, environment/config flag names, robots.txt and sitemap generators. This is React/Vite plus Django, not Next.js; no Next configuration, Helmet/next-seo default, Apache/Netlify/Vercel header rule or environment-controlled global noindex switch was found. Environment searches reported names and safe boolean values only, without exposing secrets. Production environment variables were not accessed. Live indexable homepage/blog/course responses contradict a site-wide noindex switch.

`robots.txt` already permits public crawling, blocks `/admin/` and `/api/`, and declares the five-child sitemap index. It needed no change. The reported 1,042 Search Console URLs were not supplied as a URL-level export, so that exact count and each last-crawl date cannot be independently reconciled.

## Implemented policy

- All existing public Interview course hubs, levels, articles and study briefs use index/follow. Content availability, editorial labels, publication rules, saved progress and account access are preserved. Missing routes remain excluded and return their existing errors.
- Public course pages, homepage and other already indexable content keep their existing metadata and self canonicals.
- Blog categories and searches use index/follow and canonical `https://codinghubs.in/blog`; unfiltered pagination retains its own `/blog?page=N` canonical. SSR and React navigation agree. Invalid categories and nonexistent pages retain real 404s.
- Removed the Nginx query-wide noindex map and every reference to it. Explicit private/header exclusions remain.
- `/learn/` always uses noindex/nofollow in SSR, response headers and client metadata. Its sitemap endpoint remains compatible but empty, and the master index excludes it. `/lms/`, dashboard and account pages remain private noindex routes. No authorization or API access rules changed.
- Existing functional course aliases retain their preferred primary canonical, use index/follow, and stay outside sitemaps. Existing duplicate day URLs keep their single-hop permanent redirects to article URLs. These intentional canonical exceptions prevent duplicate sitemap entries.
- Sitemaps include every eligible self-canonical built page. Undated study briefs omit optional `lastmod`; authored lesson dates still undergo source/date checks. Updated the content fingerprint ledger for changed public navigation and newly eligible hubs/levels without inventing dates for previously undated plans.

## Changed files

Metadata and navigation:

- `frontend/src/seo/learning.ts`, `frontend/src/learning/course-roadmap-seo.ts`, `frontend/src/learning/genai-seo.ts`
- `frontend/src/content-pages/BlogList.tsx`, new `frontend/src/content-pages/blog-seo.ts`
- `frontend/src/learning/CourseRoadmap.tsx`, `frontend/src/learning/CourseRoadmapLearning.tsx`
- `frontend/src/learning/useAcademySeo.ts`, `frontend/src/seo/PrivateRouteMeta.tsx`
- `frontend/nginx.conf`, `backend/apps/content/ssr.py`, `backend/apps/learning/ssr.py`

Sitemaps and regression evidence:

- `frontend/public/sitemap-index.xml`, `frontend/scripts/prerender.mjs`, `frontend/src/seo/lastmod.json`
- `frontend/scripts/validate-seo.mjs`, `validate-course-roadmaps.mjs`, `validate-genai-seo.mjs`, `validate-interview-sitemap.mjs`
- `frontend/scripts/verify-indexing.mjs`, `verify-indexing-browser.mjs`
- New `frontend/src/seo/public-indexing.test.tsx` and `blog-indexing.test.tsx`; updated `interview-indexing.test.tsx`, `day-redirects.test.tsx`, `routes.test.tsx`
- `backend/apps/content/tests.py`, `backend/apps/learning/tests.py`, and this report

## Verification

New regression checks first reproduced three failures: existing interview hubs, study briefs and published `/learn/` metadata violated the requested policy.

- `npm run build`: TypeScript, client/SSR bundles, **1,613 rendered pages**, **1,436 static sitemap URLs**, 456 redirect mappings and precompression passed. Existing bundle-size/dynamic-import warnings remain.
- `npm run validate`: content synchronization, source checks, SEO, public HTML links/reachability, all 18 locations, roadmaps and interview sitemap checks passed. Includes **1,150 self-canonical interview article/study-brief URLs**; the 40 enriched lessons retain their editorial, FAQ and authored-date assertions.
- `npm test`: **80 tests passed** across 15 files.
- `npm run lint`: passed; existing repository warnings remain.
- Disposable SQLite `manage.py test apps.content apps.learning.tests.LearningTests`: **105 tests passed**, covering published/draft blog metadata, filter canonicals, missing-page exclusions and learning sitemap/publication behavior.
- Additional custom-course and project-guide SEO/access regression suite: **27 tests passed**.
- Guest Chrome verification passed with **24 rendered-head observations**, including direct CEH/course/brief/blog visits, a published post, category navigation and reload, private screens, and hub → course → Back → searched guide navigation. Exactly one robots meta and the expected canonical were checked on public observations, with no uncaught page errors.
- Loopback Nginx syntax check passed. Its routing, rewrites, headers and built files use the production template through `seo/local-nginx.mjs`; TLS, CDN and production deployment are outside this local check.
- `node scripts/verify-indexing.mjs http://127.0.0.1:18183`: **1,511 URLs across all five sitemap children** returned 200, exactly one preferred canonical, and no HTML/Googlebot/header noindex. The total includes 75 dynamic URLs in the disposable seeded database, not a claim about production's current database inventory. Blog category/search canonicals, seven private exclusions, two aliases, eight redirect probes and ten retired/missing-page probes passed. `/sitemap-learning.xml` was empty.

Examples observed through local Nginx: `/`, `/interview/ethical-hacker-ceh-v13/`, `/courses/ethical-hacker-ceh-v13/`, `/interview/cissp/levels/2/days/9/`, `/blog`, and a published `/blog/full-stack-developer-roadmap` all returned index/follow with a self canonical and no excluding header. `/blog?category=artificial-intelligence` returned index/follow, canonical `/blog`, and no excluding header.

Detailed local evidence is saved under `artifacts/indexing-2026-12-08/` (ignored by Git): live-before responses, all-sitemap HTTP results, browser observations, build, validation, lint and test logs.

Runtime verification uses a disposable `/tmp` SQLite database and guest Chrome. Existing application databases, unrelated mobile edits, production data and deployment were untouched.

## Remaining intentional exclusions and release work

Account/login/recovery/registration, dashboard, `/lms/`, `/learn/`, enrollment/account/AI workspaces, admin/API routes, Interview Studio workspaces, newsletter confirmation/unsubscribe links, certificate verification and draft/staff previews remain noindex. Missing/retired pages retain 404/410 and exclusions.

Existing non-launch/content-availability exclusions were preserved: the Gigs pilot, imported/closed job records, empty case-study/project-guide listings, guides without anonymous instructional sections, and non-blog search/filter views. They are separate from the reported public interview/blog regression; no paid content, unpublished content or staging pilot was promoted.

The evidence above records local verification before deployment. After deploying both backend and frontend, rerun HTTP/browser checks against production; inspect CEH, a nested brief, a blog post and a category URL in Search Console using **Test live URL**. Resubmit `https://codinghubs.in/sitemap-index.xml`, then use **Validate Fix** for the noindex exclusion. Recrawling and Search Console reporting are asynchronous; index eligibility does not guarantee indexing.
