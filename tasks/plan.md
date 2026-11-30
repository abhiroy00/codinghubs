# Interview content and indexing rollout

User specification: attached request, with Phase 1 reported before implementation. Audit saved in `seo/audits/2026-12-01/`. User approved all three Generative AI samples on 1 December 2026; first batch is 40 GenAI articles.

1. Store topic-specific enrichment beside the existing GenAI source units, with `content_review_status=needs_review`, publication/public-access fields, content update timestamps, unique SEO metadata and visible FAQs. Preserve the original question banks and URL paths.
2. Render these stored fields through shared components, with visible course/level/article breadcrumbs and matching FAQ/Breadcrumb JSON-LD. Prove the first three examples end to end before extending to the remaining 37.
3. Extend completeness/publication/duplicate gates and keep placeholder/alias pages excluded. Build a dedicated interview sitemap using genuine content dates; validate all submitted URLs for eligibility, canonical identity, redirects and public access.
4. Run focused tests, source validation, a fresh build and rendered-content checks. Keep audit, content and infrastructure changes in bounded commits containing only this task's files.

No content deletion, URL-structure changes, deployment or live database writes are authorized. The five 404 and 32 low-indexing URLs remain unavailable; do not invent replacements.

Risks: source/DB content can diverge; existing test workers have startup delays; client and server robots must agree; shared question text must not inflate teaching-word counts. Existing user changes, including `lastmod.json`, must be preserved when updating only affected content entries.
