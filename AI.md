# Coding Hubs audit working record

## Coding Hub Learn release work — 2026-12-06

- Checked production. The student portal and database readiness endpoint returned HTTP 200, and the release endpoint reported `cd5ad566c4f531d16e02b5a9436e2fd2dbedb531` with `catalog_ready: true`.
- Checked the local release candidate for the LMS foundation, staff roles and audit log, organization import, student career profiles, video series and pilot readiness. Corrected the arrows and separators in the learning library and updated the platform status to reflect the implemented admin SEO report.
- The enrolled pilot and video-series suites passed all 7 tests on an isolated SQLite test database. The pilot covered review and publication, blocked access before enrollment, resume, lesson search, quiz, progress, assignment review and access revocation. The video series suite covered sequential viewing progress and certificates.
- The full local backend suite passed with 627 successful tests and 9 skips. Backend lint and migration detection passed. All 69 frontend unit tests passed, along with the production build and content, sitemap and SEO validation. The admin production build, mobile type check, and Android and iOS Expo exports passed.
- [Release PR #29](https://github.com/abhiroy00/codinghubs/pull/29) passed PostgreSQL, frontend browser and device-emulation checks, the admin build and the Android and iOS exports. Merged as `0ca648d59395d56df2b72637bf48872e24b073d5`. The main-branch workflow deploys and verifies this commit.
- The [production deploy workflow](https://github.com/abhiroy00/codinghubs/actions/runs/47668895873) completed successfully. Production reported release `0ca648d59395d56df2b72637bf48872e24b073d5` with the catalog ready. The student portal and database readiness returned HTTP 200. My Learning, Classes, Certificates, Payments, Career Profile and the staff SEO report each returned HTTP 401 without a session. The catalog counts matched the pre-deploy baseline.
- The public production catalog returned 8 courses, 0 published lessons and 0 commerce mappings. The pilot requires approved curriculum and claims, an active course mapping and an authorized learner. The Cosine Similarity sample produced the documented output and rejected empty, non-finite and mismatched vectors.
- Razorpay rejected the local test-mode credentials with HTTP 401 on a read-only authentication check. Capture verification needs working test credentials. Staging email, Expo push delivery and physical-device checks remain open. See [the launch guide](docs/coding-hub-learn-launch.md) and [project status](docs/platform/PROJECT_STATUS.md).

Updated: 2026-11-30 (Asia/Kolkata).

Release authorization, 2026-12-01: the owner approved all three SEO content samples, requested all remaining substantive changes be pushed, and explicitly authorized merging and production deployment. The earlier approval requirement below is satisfied for this release. Identical untracked files with ` 2` names remain local.

## Contract

Audit https://codinghubs.in and the existing repository read-only first; record a verified initial `BUG_REPORT.md` before changing application code. Reproduce confirmed defects, add regression tests, make minimal fixes, and record fresh results. Preserve branding, courses, URLs, existing functionality, production data and unrelated working changes. Do not fabricate claims, schedules or personal profile URLs. Production deployment, migrations, destructive changes and major architecture changes require separate approval under this request.

Baseline: `6497b3c266355d010e5afc0ef56dda682109cba8`; working branch `fix/profile-hover-menu`.

Pre-existing modifications in `frontend/e2e/account-menu.spec.ts`, `frontend/src/components/AccountMenu.tsx`, and `frontend/src/components/account-menu.css` belong to the user. Existing untracked files with ` 2` names are preserved. The permanently retired SEO Workspace is outside this audit and must not be restored.

## Architecture and boundaries

- Public frontend: React 19, TypeScript 6, React Router 7, Vite 8. Client rendering plus build-time SSR/prerendering; fixed public CSS and dynamic styles. `frontend/src/App.tsx` contains 64 path-bearing route declarations, including dynamic routes and redirects.
- Separate admin frontend: React/TypeScript/Vite; `admin-panel/src/AdminApp.tsx` contains 36 path-bearing route declarations behind admin authentication.
- API: Django 6.1, Django REST Framework 3.18, SimpleJWT, custom user model; 16 installed application domains. Repository inventory finds 83 model classes. PostgreSQL 16 in production; SQLite supported locally. Private resources use separate media storage.
- Features: accounts, Google sign-in, courses/prep/progress, learning library, leads/demo, payments/enrollments, tutors, CMS/blog/case studies, projects/guides, jobs, AI practice, staged gigs, interview studio, newsletter and certificates.
- Production: Docker Compose, nginx frontend/proxy, Gunicorn API, PostgreSQL, Certbot; opt-in newsletter/jobs/learning workers. GitHub Actions tests/builds before main-branch deployment; AWS environment retrieval and remote deployment helpers. No production credentials are copied into reports.
- SEO: static/prerendered pages plus Django-rendered CMS URLs and dynamic sitemap sections. Private route metadata and nginx `X-Robots-Tag` rules exist. Catalogue and 19 location pages have validation scripts.
- Raw static route/model inventory: `artifacts/website-audit-route-model-inventory.json`. It is an inventory of declarations, not proof that every dynamic route works.

## Plan and evidence order

1. **Read-only audit/baseline:** source boundaries, route map, existing tests, public HTTP headers/content, content synchronisation, builds, unit/backend suites, responsive/browser/SEO checks. Initial verified report created before application edits.
2. **Focused repairs:** failing regression for each verified defect, minimal fix, focused rerun. Do not treat animation clone markup as duplicate accessible content without checking semantics.
3. **Testing system:** extend existing tools with isolated public-UI/accessibility/responsive checks and appropriate CI gates; no production form submissions or intrusive live tests.
4. **Integrated verification:** builds, lint/types, unit/API/backend, metadata/sitemaps, representative browser templates, local performance before/after. Record coverage honestly.
5. **Review/handoff:** final findings, owner-dependent content, unverified external services and deployment approval. Local rollback: revert only audit-owned changes, preserving the three pre-existing account-menu edits. No database migration is planned.

## Initial baseline (before application edits)

- Public homepage GET: HTTP 200, 146,858 HTML bytes, canonical `https://codinghubs.in/`; nginx 1.27.5 sends `nosniff`, `SAMEORIGIN`, and `strict-origin-when-cross-origin`. HSTS/CSP were not present on this response; this is a hardening review item, not proof of exploitability.
- Four content synchronisation checks pass: 42 roadmaps, 161 interview resource URLs, 25 prep routes/20 curricula, and GenAI 4 levels/40 articles/400 questions/30 study days.
- Backend ruff passes. Full frontend unit, lint/types, admin build, frontend build and isolated backend suites were started; results remain pending at initial report creation. Slow reads of installed dependencies are delaying startup; do not infer failures from elapsed time.
- Existing UI coverage includes home, header, account menu, enrollment, Google sign-in, courses, campus/team, placements, notes, blog and studio. Existing CI runs only selected frontend unit tests and does not run the existing Playwright suite.
- Browser plugin instructions were read; its required Node execution tool is not exposed in this session. Existing standalone Playwright/installed Chrome is the verification fallback.

## Content dependencies

Confirmed demo date/time and three personal LinkedIn URLs were requested asynchronously. Paid course schedules/durations, placement evidence and more authored lessons need owner-supplied facts. Eighteen additional roadmaps have no published authored lessons; the UI already labels missing lessons and excludes incomplete routes from indexing. Do not generate filler to disguise missing content.

## Progress

Initial read-only audit and verified report were recorded before application edits. Focused regression tests subsequently reproduced the four UI issues and three backend issues. Fresh command results and per-defect statuses are maintained in `BUG_REPORT.md` as work continues.

During this audit another workspace operation advanced HEAD to `1e970f3945545e3c2e19ecdf4eb0289c405991fe` (removes retired SEO reporting/tooling). Preserve that commit and its file removals. The isolated runtime must apply the same removals before final tests. This removes fourteen existing backend test cases; counts before/after must not be compared as if the source inventory were unchanged. The obsolete CI inventory-test command is removed with its deleted test source; existing sitemap/metadata validations remain.

Owner clarification: demo requests should default to the next day or the learner's requested date/time. Implemented as a preference using the India calendar, with team confirmation and persistence in the existing lead notes field; no migration or invented fixed session time.

## Implemented slices and fresh integration evidence

- Footer destinations, honest team link names, logo/robot pause controls, roadmap badges, contrast/link cues, 1024px image sizing and existing 16px desktop-nav contract repaired with failing-before/passing-after browser evidence.
- Lead normalization, exact retry protection and PostgreSQL concurrency lock; generic duplicate acknowledgements; gateway transport failure response; optional IST demo preferences; immutable preference line during staff-note editing. No model/schema migration or existing record rewrite.
- The full new public gate runs 117 browser checks and all ten selected axe templates. A separate 28-case matrix exercises desktop/tablet/Android Chrome and iPhone WebKit, including actual header interactions so static prerender alone cannot pass. Exact native WebKit placard-icon noise was reproduced in an app-free video element and narrowly excluded; application errors remain fatal.
- Independent final PostgreSQL run: 573 tests executed, 565 passed and eight opt-in Docker cases skipped; PostgreSQL 18.3 is the available local runtime, production uses 16. Fourteen older tests disappeared in the concurrent cleanup commit; the audit adds a net fourteen test cases. Full current frontend unit suite: 64 passed. Frontend/admin production builds and full content/SEO validation exit 0.
- Existing stale test expectations were repaired from current source contracts, retaining all courses and strict existing blog redirect expectations. The semantic/module-count sweep completed 137 routes at 390px and 1440px: 274 checks, zero findings.
- Live read-only check: all 307 sitemap entries meet status/canonical/index rules; nine old blog URLs differ from the existing migration's 301 contract. Production migration/publication state and explicit approval are required before any change. No live forms/admin mutations, payments or SMTP sends were performed.
- All 1,615 physical built HTML files have 380 unique checked local asset paths and zero missing assets. External built-HTML anchors: 98 reachable/107; nine blocked or inconclusive. Kaggle's HEAD 404 was confirmed as GET 200; no false broken-link repair.
- Animated asset: original 2,584,600 bytes → WebP 1,536,614 bytes (40.5% smaller), 112 frames/6,000ms loop unchanged; static reduced-motion version 29,002 bytes. Visual still inspected. An immutable baseline build on loopback port 4180 and the current build on 4173 supplied the completed controlled Lighthouse comparison below.
- CI source now installs Chromium/WebKit, runs all frontend units plus UI/device gates, preserves failure evidence, and retains backend/metadata checks. It has not been pushed or executed on GitHub under this request.

## Reproduction commands

From `frontend/`, after `npm ci` and `npx playwright install chromium webkit`:

```sh
npm test
npm run lint
npm run build
npm run validate
npm run test:audit
npm run test:devices
AUDIT_BASE_URL=http://127.0.0.1:4173 node scripts/audit-public-ui.mjs
```

The browser configs start the local read-only fixture server; the standalone broad sweep needs that server already running. Normal builds run existing source-sync hooks; the baseline measurements skipped those hooks only after the source-sync checks passed, preserving the read-only initial phase. Tests in this session use `/private/tmp/codinghubs-website-audit` with lockfile-pinned fresh dependencies because the original installed packages were cloud placeholders. Source changes are made in the shared repository, synchronized into that disposable tree and checked for parity before handoff.

Backend verification uses test-only environment values, blank external provider credentials, local-memory email, and a disposable socket-only PostgreSQL cluster; `manage.py test apps --noinput` creates and destroys its test database. Never point that command/configuration at production for this audit. Docker sandbox cases and true external integrations remain explicitly unverified.

## Performance attempt ledger

| Attempt | Evidence | Decision |
|---|---|---|
| Convert animation and add motion controls | Asset2.58MB→1.54MB; initial transfer3.09MB→2.04MB; simulated LCP still~4s | Keep byte savings/accessibility; do not claim LCP win. |
| Still until robot is near viewport | Regression failed before/passed after; transfer3.09MB→0.53MB,82.77% reduction; stable dimensions | Keep, with request timing and media-size budgets. Legacy GIF uses native lazy loading. |
| Block app entry, diagnostic only | LCP2.87s with intentionally nonfunctional app | Never ship or count as passing app evidence. |
| Final controlled comparison | Three cold runs/build; LCP medians3.93s→4.02s, score ranges86–89→87–88, CLS0.00424 both, TBT59.5→24.5ms | No conclusive LCP/score gain.2.5s target open; field INP unverified. |

Format-only and final experiment runs are retained separately. Source/route correctness gates optimization; no content or validation was removed to change a score.

## Owner decision before a rendering redesign

The pasted specification explicitly says: “Request permission before database migrations, destructive changes, major architecture changes or production deployment.” Verified low-risk fixes do not meet the remaining LCP budget. Do not silently substitute a hydration/SSR redesign or claim production readiness.

Concrete next-phase proposal for review:

1. Keep React, React Router, Django, all URLs and complete crawlable SSR content.
2. Split first-viewport/header hydration from below-fold interactivity, with explicit hydration/Suspense boundaries and interaction-triggered readiness. Proposed scope: `FreeSession.tsx`, homepage section composition, `main.tsx`/`entry-server.tsx` and build-time SSR.
3. Revisit critical CSS extraction/scheduling after trace attribution. Proposed scope: `home-critical-css.mjs`, `prerender.mjs`, homepage CSS. Do not hide content or defer needed first-click behavior merely to change a benchmark.
4. Preserve auth/modal context, anchor alignment, no-JS design and SEO metadata. Test delayed/blocked CSS, first keyboard/touch action, hash navigation, complete browser/device gates and route sweep.
5. Acceptance: repeat the identical three-run mobile comparison; meet requested<=2.5s LCP without functional/CLS regressions. Field verification remains separate until an approved deployment supplies real data. Revert unsuccessful experiments using the audit-only patch.

This is a proposed architecture decision, not implemented or guaranteed to meet budget. Approval is needed before starting it. Other fixes, reports and local rollback/evidence can be reviewed independently. No push, merge, production migration, publication merge or deployment is authorized without the required next approval.

## Handoff, evidence and rollback

Final reports and raw results are in `artifacts/website-audit/` (ignored by Git). Start with `backend-full.log`, `frontend-unit.log`, `browser-final.log`, `devices.log`, `route-sweep.json`, `validation.log`, `built-assets.json`, `live-url-crawl.csv`, `external-links.json` and `lighthouse-summary.json`. Failing-before logs and the initial report checkpoint are retained alongside them. The browser HTML report is `artifacts/website-audit/browser-report/index.html`.

A second concurrent operation advanced HEAD to `132eb59df22503ee1aacc5c18860f920d4867e58` (robots rules, day-brief link rel and a one-off SEO management command). Those changes are preserved and excluded from the audit patch. The roadmap component matches the tested source. The latest robots rules were synchronized separately; validation reproduced a new login crawl/noindex conflict (BUG-017). Only the login Disallow rule was removed, and all SEO checks then passed; the added management command was copied for parity but **never invoked**. In particular, this audit did not execute its content merges or approve them.

The 42 frontend/config files (including the two preserved user source files) checked against the disposable test tree match byte for byte. The seven backend files were tested directly from this working repository in the independent final PostgreSQL run. The source manifest records hashes, preserved user edits and the current base; `source-backup.tar.gz` contains the working versions. A temporary cloud-placeholder Git read problem was investigated without changing Git metadata; copied pack headers and SHA-1 trailers validate. A successful reverse-patch check is retained as rollback evidence.

Rollback procedure (review before executing):

1. Keep the reports/evidence and current user files backed up. Run `git apply --reverse --check artifacts/website-audit/audit-owned-tracked.patch` and stop if the tree has since changed and the check fails.
2. Apply that exact patch in reverse only when rollback is desired: `git apply --reverse artifacts/website-audit/audit-owned-tracked.patch`. It excludes the user's two account-menu source files; in the existing account-menu test it reverses only four audit-owned scoped locators, retaining the user's hover regression.
3. Review `source-manifest.json` before removing any newly added audit files. Do not remove other untracked files, reset the branch, clear a stash, or reverse either concurrent commit. Keep reports/evidence if needed for review.
4. No audit migration, production data mutation or deployment occurred, so no database restoration is needed for these local changes. Any future approved release needs its own database/content backup and migration review.

The remaining rendering proposal and production redirect/publication state need owner decisions; the website is not certified bug-free or production-ready by this audit. The eight Docker tests, real provider flows and field CWV limits remain visible in `BUG_REPORT.md`.
