# Approved Generative AI batch — implementation results

Implemented locally after the user approved all three samples on 1 December 2026. Nothing was deployed or pushed. The five 404 and 32 low-indexing Search Console URLs are still unavailable, so their individual fixes remain pending.

## Result

| Measure | Before | After |
| --- | ---: | ---: |
| Distinct strong primary day/article pages (A) | 68 | 108 |
| Salvageable thin articles (B) | 40 | 0 |
| Placeholder/duplicate/redirect URLs (C) | 1,306 | 1,306 |
| Eligible self-canonical day/article URLs | 68 | 108 |
| Enriched GenAI articles flagged `needs_review` | 0 | 40 |
| Visible topic FAQs on enriched articles | 0 | 160 |

Forty GenAI articles were enriched with specific explanations, practical scenarios, common mistakes, interview preparation, four FAQs each, references and recaps. The original 400-question bank and original exercises remain available. All 40 original programs and three replacement demonstrations run successfully and match their expected output. A negative-tail validation bug in the nucleus-sampling example was corrected with regression assertions.

The content is stored in `backend/apps/courses/roadmap_content/enrichment/level-1.json` through `level-4.json`, beside the existing unit sources. Records carry `publication_status`, `is_public`, `content_review_status`, real `content_updated_at`, and unique titles/descriptions within 60/155 characters. Review status is persisted in the content files and browser exports; no database migration is needed for these file-backed interview lessons.

Independent deduplicated source teaching counts are **891–1,365 words**. The rendered audit reports **1,000–1,905 unique words** after retaining the original question bank and practice material; the three full sample replacements exceed the 1,500-word target once that retained material is included. No existing content was deleted to force the counts down. Maximum source eight-word phrase containment across topics was **0.22%**. These checks establish depth and distinctness; all 40 still require human technical/editorial review.

## Indexing, links and structured data

- Enriched material is public only when explicitly published and public. Draft/private material is excluded from article bodies, question-bank exports and sitemaps. Original question IDs are preserved when an earlier topic is hidden.
- Indexability uses unique teaching sentences, answered-question evidence, placeholder detection and public-course duplicate evidence. A private draft cannot suppress an existing public lesson. Later near copies remain excluded.
- Sixteen alias article responses now remain noindex with their primary canonical. The 1,176 placeholder day responses remain noindex. The 114 existing day redirects, with all 456 slash/prefix map entries, are preserved. No URL structure was changed.
- All 1,300 rendered day/article pages have visible breadcrumb navigation and BreadcrumbList JSON-LD. Forty article FAQ schemas use exactly the same question/answer records as their visible FAQ sections; client load-error paths remove FAQ markup when the content cannot be shown.
- Previous/next GenAI days link directly to their article destinations. Course, level and related topic links are ordinary anchors. Existing lesson navigation and related guides remain available.
- Login/account/workspace exclusions remain. API/admin headers now explicitly noindex, and search/filter responses are excluded through nginx headers and the affected CMS list metadata.

## Sitemaps and dates

`sitemap-interview.xml` contains **108** indexable, public, self-canonical lessons: 68 existing primary articles and 40 enriched GenAI articles. The master index lists this new child. `sitemap.xml` now contains the other **140** static pages, so the combined static corpus is **248** URLs without cross-child duplication. Redirecting day URLs and alias articles are absent.

Every interview entry has a valid nonfuture W3C update timestamp tied to its source. GenAI dates come from the content records; 68 legacy lesson dates come from source Git history, guarded by SHA-256 so changed source cannot silently retain an old date. The existing general ledger retains its dates for navigation-only changes. Only this task's 25 affected fingerprints and the changed sampling-example level date were committed; pre-existing user ledger changes remain in the working tree.

`frontend/scripts/validate-interview-sitemap.mjs` checks the entire built interview sitemap against source eligibility, dates, canonical identity, content presence, redirects, metadata uniqueness, duplication and visible FAQ/schema agreement. Its optional origin argument performs an HTTP crawl and checks legacy redirects, private/filter exclusions and Googlebot parity. Existing global sitemap checks also include the new child.

## Evidence and limits

See [verification.txt](verification.txt) for commands/results and [independent-content-review.txt](independent-content-review.txt) for a separate content review.

Confirmed: fresh production build/type check; full frontend content/SEO/location validation; focused frontend regression suite; code execution and expected outputs; exhaustive local built-page and sitemap validation; nginx configuration syntax. Lint exits successfully with existing repository warnings.

The exhaustive HTTP crawl is **not confirmed**. One local global crawl reached an unavailable Django upstream during startup and returned 502. A later interview-only crawl timed out at its first response; retry approval was declined, so it was not retried through another route. A direct diagnostic HEAD request returned HTTP 200. Local nginx syntax validation passed. Temporary nginx and Django servers were stopped. No claim is made that all production response headers or Google indexing have changed.

## Review and remaining work

- [All 40 needs-review URLs](needs-review.csv).
- [Before page audit](pages.csv) and [before course counts](courses.csv).
- [After page audit](after/pages.csv) and [after course counts](after/courses.csv).
- Human technical/editorial review remains outstanding; style/depth sample approval does not replace that review.
- Supply the five actual 404 and 32 discovered/crawled-not-indexed URLs to finish the requested URL-specific work and priority ordering.
- Before deployment, run the optional HTTP checker in an approved environment and review the resulting server responses. Deployment and Search Console resubmission were not performed.
