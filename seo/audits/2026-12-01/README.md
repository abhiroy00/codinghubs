# Interview indexing audit — 1 December 2026

Phase 1 report. No application code, active content, database records, robots directives, redirects or sitemaps were changed. Existing uncommitted work was preserved. These counts describe the current local source and fresh anonymous server rendering, not Google's index.

## Results and first batch

| Classification | URLs | Meaning |
| --- | ---: | --- |
| A | 68 | Distinct primary articles with at least 600 unique teaching words; all already have index directives and self canonicals. |
| B | 40 | Generative AI articles with 413–557 unique teaching words; all currently noindex. This is the first enrichment batch. |
| C | 1,306 | 1,176 placeholder study briefs, 114 existing day-to-article redirects, and 16 alias articles. Preserve redirects and keep placeholders excluded. |
| Total | 1,414 | 1,300 independently rendered day/article pages plus 114 redirected day URLs, across 43 course slugs. |

The 16 alias articles currently have `index, follow` and point their canonical at the primary course. They are excluded from sitemaps already. This is intentional in the current implementation but differs from the requested rule that duplicates remain noindex. Class C does not mean deleting useful primary content or breaking saved progress.

There are no class-A primary articles waiting for a simple noindex removal under this audit's stricter measurement. Content enrichment is the practical opportunity. Forty articles in `generative-ai` fit the requested maximum batch of 30–50 pages; prepare only three approval samples before expanding it.

Files:

- [pages.csv](pages.csv): every day/article URL, classification, unique word count, headings, distinct code examples, FAQ count, interview questions, internal links, similarity, canonical, robots, source location and reason.
- [courses.csv](courses.csv): A/B/C counts for every course, with alias identity and redirects separated.
- [measurements.json](measurements.json): totals and directive exceptions.

## Measurement method and limits

Fresh `renderAll()` from `frontend/src/entry-server.tsx` produced 1,612 static pages, including 1,300 day/article responses. All 1,290 declared day routes (43 courses × 30 days) are accounted for, including the 114 redirecting routes; the 124 article routes are accounted for independently. Course/level hubs and standalone `/interview/guides/` are not included in the requested day/article classification.

The HTML was parsed as elements, selecting `<main>`. Navigation, header/footer, forms, controls, scripts, styles, SVGs, progress indicators, resource actions, and the shared company/project-preparation section were excluded from teaching text. Repeated text blocks or sentences found in three primary course families or six distinct pages of one family were excluded. Canonical course families were used so an alias copy cannot erase the primary lesson's teaching content. Generated GenAI assignment and coding-instruction paragraphs were excluded explicitly. Repeated sentences within a page were counted once. Words are Unicode letter/number tokens, not a count of distinct vocabulary items. Code contributes tokens when part of the teaching content.

`headings` counts headings in the retained teaching area, including ordinary structural headings; `code_examples` counts distinct `<pre><code>` bodies, excluding explicitly labelled expected-result figures. An output shown as plain `<pre>` is not counted as a code example. Interview Q&As are measured separately from FAQs. No rendered day/article page currently has a dedicated visible FAQ block or FAQPage JSON-LD. Internal links count actual anchors inside the main area after controls are removed, including lesson navigation but excluding fragment-only links; both total anchors and distinct destinations are provided.

The near-duplicate score is directional containment of a page's distinct eight-word teaching shingles in another page of the **same course**: intersection / this page's shingles. It is computed before corpus-wide repeated-text suppression, so removing repeated sentences does not conceal duplication. A score of 1 means all those phrases occur in the comparison page. Empty or short pages cannot be judged by a score alone. Class C uses explicit placeholder wording, canonical aliases, existing redirects, empty content, or ≥80% containment with at least 100 retained teaching words. Redirects have no independent teaching body: `words=0`, other body metrics blank, and target metrics in separate columns. Alias classification is additionally based on the explicit course mapping, even if within-course similarity is low.

A/B labels establish content depth and a distinct topic using these rules. They are not technical or editorial approval, a promise of indexing, or a semantic plagiarism detector. Threshold edge cases deserve human inspection. This report is independent of the November 23 audit; different removal rules and updated source mean its counts should not be copied forward.

## Where content actually lives

1. **Interview prep for ordinary courses:** `backend/apps/courses/prep_content/<curriculum>/day-NN.json` and `_meta.json`. There are 20 curricula. `PrepCurriculum` maps course slugs; `PrepLesson` stores title/module/level plus JSON `content`, `edited_in_admin`, and `updated_at` in `backend/apps/courses/models.py`. `seed_prep_content` validates files, seeds on deploy, and preserves lessons edited in admin.
2. **Public ordinary-course articles:** `frontend/scripts/sync-course-roadmaps.mjs` reads those source JSON files, skips `_status` drafts and lessons failing its completeness rule, and exports `frontend/src/learning/course-roadmaps/*.json` plus manifests. `CourseRoadmapLearning.tsx` and `DayLesson.tsx` render theory, examples, interview answers and practice. Public static articles do **not** query `PrepLesson` at request time. Admin edits can therefore diverge from the static content until the file/export flow reconciles them.
3. **Missing ordinary-course days:** generated from `frontend/src/learning/catalog.ts` by the roadmap exporter. Their focus, assignment and checklist are self-guided plans; templates explicitly say checked theory/answers are pending. They are not 600 unpublished rich lessons waiting for a robots switch.
4. **Generative AI interview articles:** the 40 units in `backend/apps/courses/roadmap_content/units-1.json` through `units-4.json`, with sources in `sources.json`. `sync-genai-content.mjs` exports `frontend/src/learning/genai-generated/`; `GenAILearning.tsx` renders the matching article, ten topic questions, code and assignments. This separate pipeline does **not** currently enforce a `_status` draft guard. It must be extended before putting unapproved drafts in the live source arrays.
5. **Other learning pages:** `/learn/` is a separate Django system. `Concept.content` and the immutable `Concept.published` snapshot live in the DB; reviewed source lessons use `backend/apps/learning/content/<slug>/metadata.json`, `lesson.md` and `assessment.json`. `apps/learning/ssr.py` renders published snapshots, not `/interview/.../days/` pages. Fixing that module alone will not fix interview indexing.
6. **Existing drafts:** `seo/drafts/` is outside build inputs. Its README requires review before promotion; it contains CISSP drafts despite the README's stale statement that no drafts exist. Preserve them.

The local database was opened read-only: 600 prep lessons, 20 prep curricula, zero admin-edited prep lessons, and zero Concept rows. This is local evidence, not a production DB inventory. Neither prep lessons nor GenAI unit schemas currently expose the requested `content_review_status` field. The existing Concept workflow has different review fields.

## Complete robots and response-header rule inventory

| Location | Current behavior |
| --- | --- |
| `frontend/src/seo/robots.ts` | COMPLETE → `index, follow, max-image-preview:large`; THIN/PLACEHOLDER/unknown → `noindex, follow`; private → `noindex, nofollow`. Lesson thresholds: 600 words, five answered questions, no placeholder, no preferred duplicate. Guide threshold: 400 words; ordinary hubs need one complete lesson. The helper accepts duplicate evidence but exporters do not currently compute a corpus similarity score. |
| `backend/apps/content/robots.py` | Python directive twin and hub minimum; values checked by existing tests. It does not independently measure lesson words. |
| `frontend/scripts/sync-course-roadmaps.mjs` | Source teaching-word count recursively includes strings in definition/theory/examples/use cases/demonstration/takeaways/interview/practice. Counts answered questions and placeholder markers, but does not remove repeated sentences, generic answers, code/test strings or measure duplicate containment. Only accepted lessons become articles. Others remain placeholder day plans. |
| `frontend/scripts/sync-genai-content.mjs` | Source words from concept/mechanism/boundary/example/application/code/output/angle answers, with question and placeholder gates. Preserves all 40 article routes with computed status; all 40 currently fail the article completeness gate. |
| `frontend/src/learning/course-roadmap-seo.ts` | Exported articles treated COMPLETE; empty/study-brief days PLACEHOLDER; a day with an article is THIN metadata and canonicalizes to that article, with HTTP redirect handled separately. Levels require a complete article. Aliases canonicalize to the primary course without changing the index directive. Missing entries noindex. |
| `frontend/src/learning/genai-seo.ts`, `genai-content.ts` | Article directive follows exported status; day metadata THIN and canonicalizes to the first article. Published GenAI level overviews have a separate rule: at least one non-placeholder summary plus questions and days; they can be indexed even while individual articles remain thin. |
| `frontend/src/seo/learning.ts` | Course catalogue/directory indexable; ordinary interview hubs depend on complete lesson counts; GenAI hub depends on its published overview evidence. Unknown or empty interview courses noindex. Prep aliases canonicalize to primary courses. |
| `frontend/src/seo/interview-guide.ts` | Standalone topic guides use 400-word guide rule and placeholder checks. |
| `frontend/src/seo/site.ts`, `learning/LearnFrame.tsx`, `learning/useAcademySeo.ts`, `learning/Academy.tsx`, `learning/Learning.tsx` | Marketing/editorial static-page metadata follows the declared indexability; reviewed editorial landing pages explicitly COMPLETE. Academy uses passed completeness/hub evidence. |
| `frontend/src/entry-server.tsx`, `scripts/prerender.mjs` | Static head emits passed robots or indexable/noindex fallback. Sitemap candidates must be indexable and self-canonical; build rejects noindex or conflicting canonicals. Shell remains noindex. Canonical cleanup removes another noindex target from noindex pages. |
| `frontend/src/seo/useSeo.ts`, `PrivateRouteMeta.tsx` | Client navigation writes/restores robots and canonicals. Login/register/password/dashboard/enroll/account/AI screens explicitly private and clear public canonical/JSON-LD. |
| `frontend/index.html`, `admin-panel/index.html`, `admin-panel/src/AdminApp.tsx` | App shell and admin app emit `noindex, nofollow`; admin also applies it on mount. |
| `frontend/src/studio/Studio.tsx`, `community/Newsletter.tsx`, `gigs/GigsPage.tsx`, `content-pages/BlogList.tsx` | Studio workspace private, public studio landing separate; newsletter confirm/unsubscribe private; gigs pilot noindex/follow; blog list follows API indexability. |
| `backend/apps/learning/ssr.py` | `/learn/` previews noindex/nofollow; published concept version > 0 treated COMPLETE after editorial publication; inactive/missing paths return 404; course/directory indexed after a published concept exists. |
| `backend/apps/content/services.py` | Published blog/case detail SEO indexable; preview noindex/nofollow. Publication visibility is enforced by the callers/public querysets. |
| `backend/apps/content/ssr.py` | Writes robots meta centrally. Preview or any non-200 response also gets X-Robots-Tag noindex/nofollow. Not-found meta noindex/follow. Blog/case listings index if nonempty and no text search; category/industry filtering can remain indexable, which differs from the requested blanket filter rule. |
| `backend/apps/shop/payloads.py`, `shop/ssr.py` | Preview private. Guides need actual enabled anonymous instructional content; paid sections only qualify when preview is public. Guide-list categories/search noindex. Project search noindex, but project category/difficulty filters can still index. Published project details indexable. |
| `backend/apps/content/directory_seo.py`, `directory_ssr.py` | Active tutor profiles/directories indexable; jobs require open and not imported. Imported/closed job details noindex/follow. Missing records 404. Directory sitemap only active tutors and open manually authored jobs. |
| `backend/apps/courses/pages.py`, `newsletter/ssr.py` | Active public custom-course pages and published newsletter/brochure pages explicitly indexable. |
| `backend/apps/certificates/views.py` | Certificate responses use X-Robots-Tag `noindex, nofollow, noarchive`. |
| `backend/apps/gigs/ssr.py`, `gigs/views.py` | Public pilot noindex/follow meta and header; private/files responses noindex/nofollow headers. |
| `frontend/nginx.conf` | X-Robots-Tag noindex/nofollow for retired-store 410 document, studio workspace, login/register/password/dashboard/enroll/account/AI/gigs workspace, admin app/assets, newsletter confirm/unsubscribe. Certificate verify adds noarchive. Public gigs noindex/follow. `/api/` and proxied `/admin/` have **no blanket X-Robots-Tag here**; add explicit coverage in a later implementation. |

The central helper is not the only policy: several CMS, directory and marketing pages explicitly declare indexability. No crawler-user-agent content branching was found in the inspected interview rendering path. Reading is public; progress, grading and account actions are separate. An HTTP-level parity check for every production route is still required before rollout.

## Canonicals, links, structured data and sitemaps

- All 68 current primary article candidates have absolute self canonicals. Sixteen article aliases point to their primary equivalent and are absent from the sitemap. Forty thin GenAI articles currently have self canonicals and noindex.
- There are 114 existing day redirects, with 456 map entries covering current/legacy prefixes and slash variants. Retain them. GenAI's 30 day routes already redirect to article routes; adding those day URLs to a sitemap would be incorrect.
- No legacy `/interview-prep/` anchor was found in freshly rendered main-content day/article links. Remaining source mentions are the intentional redirect machinery and a stale preview message in `seed_genai_pilot.py`, not public lesson navigation.
- All 1,300 rendered day/article pages have BreadcrumbList JSON-LD. They have **no visible breadcrumb navigation**; add matching course → level → lesson breadcrumbs in the shared rendering components.
- Existing `LessonNav.tsx` provides previous/next **published article** links plus related topic guides; level and course links are elsewhere. No day/article FAQ block or FAQPage JSON-LD currently exists.
- Current article metadata exceeds the requested tighter limits on 35 titles (>60 characters) and 106 descriptions (>155 characters). Existing ordinary-course limits are 65/165 and GenAI descriptions can be 165. Titles/descriptions need a batch-wide uniqueness check as well as shorter limits.
- `frontend/public/sitemap-index.xml` names static, content, shop and directory child sitemaps. Learning sitemap deliberately omitted while no concepts are published. There is no dedicated interview child sitemap yet.
- Static `sitemap.xml` already contains 68 primary article URLs and zero day URLs. It uses a content-hash/date ledger in `frontend/src/seo/lastmod.json` and omits dates when hashes differ; it does not stamp every build date. Preserve genuine update dates when splitting out the interview sitemap.
- Existing checks: `scripts/validate-seo.mjs`, `validate-genai-seo.mjs`, `validate-course-roadmaps.mjs`, `seo-smoke.mjs`, `verify-indexing.mjs`, and `seo/check-urls.mjs`. Together they cover robots, canonicals, known redirects, sitemap candidates and public HTTP smoke checks. The dedicated interview sitemap and new publication/review gates still need tests.

## Live spot checks

Public requests on 1 December 2026 IST confirmed:

| URL | Result |
| --- | --- |
| `/interview/cissp/levels/1/days/1/` | HTTP 200, `noindex, follow`, absolute self canonical; matches the local placeholder rule. |
| `/interview/python-training-course/levels/1/days/1/` | HTTP 301 directly to `/interview/python-training-course/levels/1/articles/day-1/`. |
| `/interview-prep/python-training-course/levels/1/days/1/` | Same single-hop HTTP 301 to the article. |
| `/sitemap.xml` | HTTP 200; 208 static URLs, 68 articles, zero days, 196 entries with lastmod. Every listed URL matches an eligible fresh local-render candidate. This is a metadata comparison, not an HTTP crawl of all 208 URLs. |
| `/sitemap-index.xml` | Same four child sitemaps as local source. |

The web fetch tool could not retrieve the original live sample URLs. A separate network request for the GenAI sample was declined and was not retried. No live GenAI response was verified. Production DB contents, all dynamic sitemap URLs and Search Console counts were not independently audited. The supplied 565/1.15K/988 figures remain user-provided context; 208 above is only the current static child sitemap, not the total of all child sitemaps.

## Verification evidence and remaining gates

- PASS: `node scripts/sync-course-roadmaps.mjs --check` (42 ordinary-course roadmaps).
- PASS: `node scripts/sync-genai-content.mjs --check` (40 articles, 400 questions, 30 GenAI days).
- PASS: `node scripts/sync-prep-content.mjs --check` (25 course routes, 20 curricula).
- PASS: fresh in-memory anonymous server render; 1,612 pages and 456 redirect-map entries captured. Vite's optional HMR websocket could not bind under the sandbox; server rendering completed successfully without a listening HTTP server.
- PASS: exhaustive local route accounting and sitemap-candidate comparison described above.
- Existing focused frontend/backend SEO tests were started; final results are recorded separately in `verification.txt` after completion. No production fixes were made to obtain green checks.

Before rollout: approve three enriched GenAI samples; add stored review/publication/FAQ/SEO metadata and a safe draft gate; enrich the remaining 37 only after sample approval; enforce anonymous publication/completeness/duplicate eligibility consistently; add visible breadcrumbs and FAQ schema matching visible text; create and validate the dedicated interview child sitemap; run complete HTTP checks in the deployment environment.

The five 404 URLs and 32 discovered/crawled-not-indexed URLs were not supplied (the request contains placeholders). Their individual fixes and priority ordering remain pending the actual URLs. Do not guess redirects or send these URLs to the homepage.
