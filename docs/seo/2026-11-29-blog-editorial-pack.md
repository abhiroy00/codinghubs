# Coding Hubs: twenty-topic editorial pack

Prepared on 29 November 2026 from the owner's supplied twenty-topic brief. The deliverable is complete English article copy, not outlines. The original topic, keyword and requested-link instructions are preserved in `backend/apps/content/seed_data/editorial_20261129/brief.txt`.

The pack contains twenty HTML bodies, 15,918 body words, sixty visible FAQ answers and a CMS metadata manifest. Each article has an opening answer, descriptive section headings, practical explanations, relevant examples, internal links and direct source references. The numbered guides contain all fifty ML MCQs with four options and explanations, fifty SQL interview questions with answers, and twenty-five Git commands.

## Review the copy

Open `artifacts/blog-editorial-20261129/index.html` for a searchable, printable reading preview of all twenty articles. Source bodies and metadata are in `backend/apps/content/seed_data/editorial_20261129/`. The preview is a local review artifact with `noindex`; it is not a public blog route.

All primary and secondary keywords match the original brief. Titles are at most sixty characters, and descriptions are at most 155 characters. These are editorial targets, not guaranteed search-display widths or ranking rules. There are no fabricated authors, salary promises, testimonials or actual course prices. The fees article explicitly labels its arithmetic example as hypothetical and directs readers to a current quotation.

## Preserve existing URLs

Java roadmap copy targets `/blog/java-full-stack-developer-roadmap`. Resume copy targets `/blog/developer-resume-for-freshers`. These two are revision proposals for existing articles; the importer leaves their current content untouched. With `--include-revisions`, it creates separate unpublished entries ending in `-editorial-draft-20261129`, labelled `(Revised draft)` in the admin list. Compare these drafts with the originals before replacing live editorial work.

Requested legacy internal links are mapped to current destinations in the manifest:

| Requested slug | Current destination |
| --- | --- |
| ai-engineer-roadmap-for-beginners-your-complete-guide-to-starting-in-2026 | how-to-become-an-ai-engineer |
| what-is-an-ai-engineer | what-is-ai-engineering |
| coding-classes-near-pitampura | python-course-in-pitampura-beginner-to-job-ready-roadmap |
| computer-and-coding-classes-near-netaji-subhash-place | computer-and-coding-classes-near-netaji-subhash-place-nsp |

All resolved internal-link targets were checked against the fetched live content sitemap. This verifies inventory membership, not every possible server or firewall condition.

## Import new drafts

The pack is outside the legacy `seed_data/blog_posts/` directory so the old publishing migration does not automatically publish the new copy on a fresh database.

From `backend/`, preview the proposed import with:

```bash
python manage.py import_editorial_drafts
```

To create the eighteen new articles as unpublished CMS drafts:

```bash
python manage.py import_editorial_drafts --apply
```

`--slug <pack-slug>` limits either operation to one entry. The importer verifies source fingerprints and the CMS HTML allowlist, preserves existing posts and redirected slugs, and never assigns a publication date. Repeated import does not create duplicates or overwrite drafts edited in the CMS.

To stage all twenty entries in the admin Blogs section, including two separate revision drafts:

```bash
python manage.py import_editorial_drafts --apply --include-revisions
python manage.py verify_editorial_drafts
```

The production deployment runs both commands after ensuring the existing admin account. Verification reads each expected entry through the authenticated staff blog-list view and stops deployment if an entry is missing. Its read-back evidence is retained in the deployment log. The operation stages drafts only; it does not publish them or replace existing public articles. In the admin panel, choose Blogs and the Draft status filter, with Newest first ordering.

The existing CMS supplies server-rendered article pages, BlogPosting and breadcrumb metadata, and public-only sitemap/feed/llms listings when an article is deliberately published. Visible FAQs are useful content; their presence does not guarantee a rich result or inclusion in an AI answer. No special schema or `llms.txt` claim is used as a promise of GEO/AEO performance. See [Google's AI features guidance](https://developers.google.com/search/docs/appearance/ai-features).

## Verification

```bash
python3 scripts/validate_blog_editorial.py
python manage.py test apps.content.test_editorial_drafts
```

The content validator checks all twenty original keyword/link requirements, unique metadata, heading structure, safe source HTML, FAQ coverage and the complete numbered lists. It executes five self-contained Python examples and all ten SQL query examples against their expected rows, and syntax-checks both provider-dependent Python examples and the Playwright spec. The SQLite examples also enable foreign-key enforcement.

Importer and admin-list tests cover read-only preview, unpublished and repeatable import, preservation of live originals and edited drafts, redirected URLs, all twenty entries appearing through the staff API, missing-entry detection, and the requirement for an existing staff account. The focused run uses isolated in-memory Django tables; the full backend suite runs in GitHub CI before deployment.

The exact Playwright test extracted from article twenty passed in a headless Chromium browser. The twenty-article reading preview was checked at 390px and 1440px widths without horizontal page overflow, and screenshots were visually inspected. Ruff passed for the importer, pack loader, importer tests and content validator.

Hosted RAG and LangGraph examples require provider credentials and were not sent to a paid API. Their imports and usage were checked against current official documentation; their full provider execution remains unverified. Course access/certificate conditions and batch quotations should be rechecked at publication time. The draft source contains no unverified numeric offer to update.
