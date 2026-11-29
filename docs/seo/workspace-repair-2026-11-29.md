# SEO workspace login and website connection repair

The owner requested an email login ID, the existing CodingHubs website theme, and a working website-add flow at `/seo/`.

## Observed failures

- Email IDs were rejected by both the browser and API username patterns.
- Adding the same website returned a generic conflict. The existing CodingHubs site was already saved, but had no imported search data or crawl evidence.
- A failed login tried to store a 64-character throttle key in PostgreSQL's 32-character `state_tokens.tenant_id` field, producing a server error instead of an incorrect-password response. SQLite did not enforce that width.
- The mobile navigation could exceed the viewport without scrolling, hiding System & privacy.

## Resulting behavior

- Existing usernames continue to work. Email login IDs are accepted, and the authenticated account settings can change the login ID after password reauthentication. The account, password hash, tenant and sites are preserved; sessions and CSRF are rotated. Hosted bootstrap credentials are retired after an ID change so diagnostics cannot return stale credentials.
- Website URLs accept a bare domain and surrounding whitespace. Origins remain canonicalized and public-address validation still applies. Adding an existing origin selects the existing site without overwriting its name, relationship, schedules or evidence.
- The add-site permission checkbox explicitly starts a bounded crawl for a new site. Its successful completion queues a persisted analysis. Repeated additions do not queue another initial crawl. Inline errors and a disabled submit button make connection failures visible.
- The overview explains the next steps for a connected website: review the technical crawl and connect/import Search Console for actual search metrics. Search data is never invented from crawling.
- The workspace uses CodingHubs' existing logo, self-hosted Poppins fonts, blue `#0062fa`, navy `#0b1424`, white surfaces and matching chart accents. Mobile navigation scrolls, and account settings work before adding a site.

## Verification

Regression tests cover email login, password reauthentication, CSRF, duplicate IDs, session revocation, tenant/data preservation, bootstrap retirement, canonical duplicate sites, crawl consent and bounded initial jobs. Worker tests cover persisted follow-up analysis. The real PostgreSQL CI fixture additionally checks incorrect-password responses, login-ID changes and duplicate selection.

Browser tests exercise the `/seo/` prefix, email login, website creation, duplicate selection, imports, twenty analysis agents, retrieval, crawling, account changes and responsive controls with synthetic data in an isolated temporary database. Production verification uses the real owner's site and private credentials; no synthetic source data is uploaded to production.

Local dependencies had macOS offloaded files, so Python verification uses an isolated temporary environment installed from the unchanged `uv.lock`, and frontend dependencies were restored from the unchanged npm lock. Docker is unavailable locally; the existing CI container fixture is required before release. Runtime credentials and screenshots remain excluded from Git.
