# Generative AI enrichment

`level-N.json` stores additional teaching material keyed by the existing unit slug. The original explanations, examples and ten question-bank angles remain in `../units-N.json`. This is source content, not template text.

Each record declares `publication_status`, `is_public`, `content_review_status`, `content_updated_at`, bounded unique SEO metadata, an introduction, sections, common mistakes, visible FAQs, takeaways and technical references. AI-authored records remain `needs_review` until a human reviews the actual lesson. Sample depth/style approval is not technical approval of every article.

`supplement` adds material to the existing core lesson; `replacement` displays the approved full lesson body while preserving the original unit/question bank and coding exercise. Optional replacement code includes its exact expected output and walkthrough. The first three full drafts remain in `seo/drafts/generative-ai/` as approval evidence.

The exporter excludes draft/private records from public article bodies and question banks, preserves original topic positions for progress IDs, measures teaching text without repeated sentences, and suppresses later near-duplicate public topics. Drafts cannot disqualify public lessons. Set the real update timestamp when editing content; do not update it just for builds or indexing-policy changes.

From `frontend/`, run `node --test scripts/interview-content.test.mjs`, `npm run genai:sync`, `PYTHON=python3 npm run validate:genai`, and after building `node scripts/validate-interview-sitemap.mjs`. The built validator checks distinct topic/FAQ/SEO text, public completeness, visible FAQ/schema agreement and every interview sitemap candidate. The HTTP checker `node ../seo/check-urls.mjs <origin>` additionally checks server headers, status and redirects.

Legacy ordinary-course timestamps in `../lesson-dates.json` come from source-file Git history and are protected by SHA-256. If one of those lessons changes, record its actual `content_updated_at` in the authored lesson JSON; the exporter prefers that explicit value. Never replace update dates with deployment time.
