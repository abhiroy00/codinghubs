# Claude Cowork task: Google Search Console follow-up for codinghubs.in

You are helping the founder of Coding Hub School of AI (https://codinghubs.in) clean up indexing in Google Search Console
(GSC) after a site update. Work in the founder's browser, where they are signed in to GSC. The property is
`https://codinghubs.in` (use the Domain property `codinghubs.in` if that is the one listed).

## What changed on the site (for your context)

- **Notes:** every note now has its own page, e.g. `https://codinghubs.in/notes/dl/word2vec/`. The old URLs
  `/notes/<subject>/?topic=<slug>` now permanently redirect (301) to these. There are 1,078 notes, listed in a new
  sitemap, `sitemap-notes.xml`.
- **Sitemaps:** `https://codinghubs.in/sitemap-index.xml` is the single entry point. It lists `sitemap.xml`,
  `sitemap-interview.xml`, `sitemap-notes.xml`, `sitemap-content.xml`, `sitemap-shop.xml` (project guides, currently
  empty, which is expected) and `sitemap-directory.xml`.
- **Interview day pages** (`/interview/<course>/levels/<n>/days/<n>/`) got descriptive titles, but they are still
  indexable. Their indexing is still being decided, so do not ask Google to drop or re-crawl them.

## Rules

- **Do not** use the Removals tool, change settings, add or remove users, or delete the property.
- **Do not** submit any sitemap other than `sitemap-index.xml`.
- Only click "Validate fix" on the issues named below.
- Before any irreversible action, such as removing a submitted sitemap, state what you are about to do and wait for
  the founder's OK.
- Record every action and its result (date, what you clicked, what GSC showed) for the final report.

## Step 1: Sitemaps (Indexing → Sitemaps)

1. Note every sitemap currently listed, with its status, last read date and discovered URL count.
2. Submit `sitemap-index.xml` again (type `sitemap-index.xml` in "Add a new sitemap" and click Submit).
3. If `sitemap.xml` is also listed on its own (submitted separately from the index), ask the founder, then remove only
   that separate entry. It stays covered through `sitemap-index.xml`, so nothing is lost.
4. Wait a minute and refresh. Confirm `sitemap-index.xml` shows "Success" and lists 6 child sitemaps. Open it and note
   the discovered URLs per child sitemap. Expected roughly: sitemap.xml 286, sitemap-interview.xml 1,150,
   sitemap-notes.xml 1,078, sitemap-content.xml ~113, sitemap-shop.xml 0, sitemap-directory.xml 3. Google may need
   a few hours to read new children; if a child shows "Couldn't fetch", note it and check again later instead of
   resubmitting repeatedly.

## Step 2: Page indexing issues (Indexing → Pages)

Note the current totals (indexed / not indexed) and the count for each reason under "Why pages aren't indexed".
Then handle these reasons:

1. **"Alternate page with proper canonical tag"**: these were the old `?topic=` note URLs. Open the issue, check 3–5
   example URLs with URL Inspection (top search bar) and confirm Google now sees a 301 redirect to a
   `/notes/<subject>/<slug>/` page. If they do, click **Validate fix**.
2. **"Page with redirect"**: expected to grow as Google finds the old `?topic=` URLs redirecting. This is correct.
   **Do not** validate.
3. **"Not found (404)"**: open the examples. These are **genuine** 404s and must stay 404: `/users/1`, `/posts/1`,
   `/auth`, `/payments`, `/python-vs-java-for-beginners` and unknown note slugs. Click **Validate fix** only if all
   the listed examples are either now working pages or genuinely removed pages. Otherwise do not validate, and list
   the URLs in the report.
4. **"Excluded by 'noindex' tag"**: **do not** validate yet. List the example URL patterns you see (for example
   `/case-studies`, `/learn/…`, `/lms/…`, `/blog?category=…`). Some are intentional, and the interview decision is
   still open.
5. **"Crawled – currently not indexed"** and **"Discovered – currently not indexed"**: no button to press. Note the
   counts and 10 example URLs each, grouped by section (notes, interview, blog, other).

## Step 3: Request indexing for 10 new note pages (URL Inspection)

For each URL below: paste it into the URL Inspection bar, wait for the result, click **Test live URL**, and confirm:
- "URL is available to Google";
- the user-declared canonical is the same URL;
- indexing is allowed.

Then click **Request indexing**. GSC allows about 10 requests a day, so stop if it says the quota is reached, and
list the remaining URLs for tomorrow.

1. https://codinghubs.in/notes/dl/word2vec/
2. https://codinghubs.in/notes/machine-learning/svm-classification/
3. https://codinghubs.in/notes/generative-ai/chunk-overlap/
4. https://codinghubs.in/notes/python/functions-in-python/
5. https://codinghubs.in/notes/sql/inner-join/
6. https://codinghubs.in/notes/dl/backpropagation-intro/
7. https://codinghubs.in/notes/generative-ai/rag/
8. https://codinghubs.in/notes/agentic-ai/agent-loop/
9. https://codinghubs.in/notes/html/semantic-html/
10. https://codinghubs.in/notes/machine-learning/k-means/

If the live test shows anything other than "available", a canonical pointing elsewhere, or "noindex", do **not**
request indexing. Record the exact message instead.

## Step 4: Spot-check one redirect

In URL Inspection, test `https://codinghubs.in/notes/python/?topic=functions-in-python`. The live test should report
that the page redirects to `https://codinghubs.in/notes/python/functions-in-python/`. Report what it says.

## Step 5: Report back

Give the founder a short report with:
- a table of sitemaps (status, last read, discovered URLs) before and after;
- indexed / not-indexed totals and each "Why pages aren't indexed" reason with its count;
- which issues you clicked "Validate fix" on, and which you deliberately left alone and why;
- the 10 URL Inspection results (available? canonical? requested?);
- anything unexpected, such as fetch errors, a canonical Google chose differently from ours, or soft 404s, with the
  exact URLs.

Suggest checking again in 7 days: sitemap discovered counts, the "Alternate page with proper canonical tag"
validation progress, and whether the indexed count is rising for `/notes/` pages (use Performance → Pages filtered by
URLs containing `/notes/`).
