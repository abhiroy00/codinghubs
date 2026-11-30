# Coding Hubs — verified website audit

Audit date: 2026-11-30 (Asia/Kolkata). Baseline commit: `6497b3c266355d010e5afc0ef56dda682109cba8` plus the preserved account-menu working changes.

This initial report was written after read-only repository/public-page inspection and before application modifications. Findings below distinguish direct source evidence, runtime checks, content dependencies and recommendations. Counts are limited to the findings actually established here.

## Confirmed defects — initial report, updated with repair evidence

### BUG-001 — named footer course links open the generic catalogue

- Severity: Medium.
- Affected URL: `/` and public pages using the shared footer.
- Affected file: `frontend/src/locations/FsShell.tsx`, Popular Courses section.
- Reproduction: inspect or activate any of the first seven named course links in the footer.
- Expected: each named course opens its existing course detail URL.
- Actual: all seven targets are `/courses/`.
- Root cause: the map over `COURSE_NAMES.slice(0, 7)` uses a constant link target.
- Evidence: direct source inspection of the footer loop; course slug mappings already exist in the location registry/catalogue. No course or URL deletion is needed.
- Fix implementation: seven explicit existing course-detail destinations; catalogue and URLs preserved.
- Test result: BUG-001 browser regression failed on the baseline and passed after repair, including destination HTTP/canonical checks.
- Current status: Fixed locally; included in the 117-case passing browser suite.

### BUG-002 — institute LinkedIn links are labelled as personal profiles

- Severity: Medium.
- Affected URL: `/#team`.
- Affected files: `frontend/src/pages/free-session/team.json`, `HomeTeam.tsx`.
- Reproduction: inspect the link names/targets for Abhishek Kumar, Sandeep Sharma and Vandana Prajapat.
- Expected: accessible and visible labels truthfully describe the destination.
- Actual: three “Connect with [person] on LinkedIn” links point to the same institute profile.
- Root cause: institute URLs are treated as personal URLs by an unconditional link label.
- Evidence: three identical institute URLs in the supplied data; template creates personal accessible labels for every entry.
- Fix implementation: three institute destinations visibly/accessibly say “Coding Hubs on LinkedIn”. The supplied individual profile stays unchanged and its accessible name contains its visible label, “Connect on LinkedIn”.
- Test result: baseline behavioral test and axe label-in-name check failed; both pass after repair.
- Current status: Fixed locally without inventing personal URLs. Verified personal replacements remain an owner content decision.

### BUG-003 — indefinitely scrolling tool logos lack a keyboard-accessible pause control

- Severity: Medium.
- Affected URL: `/`, “Learn on the tools the industry uses”.
- Affected files: `frontend/src/pages/free-session/HomeExplore.tsx`, `home.css`.
- Reproduction: use a keyboard or touch device to reach the logo wall with normal motion preferences.
- Expected: automatically moving content lasting more than five seconds has a usable pause/resume mechanism (WCAG 2.2.2).
- Actual: two infinite CSS animations run for 46/52 seconds per loop; only hover/reduced-motion pauses exist.
- Root cause: no explicit pause state or control, unlike the placement/campus carousels.
- Evidence: `LogoWall` renders no button; `.lw-track` has infinite animation and hover-only pause rules.
- Fix implementation: native pause/resume button, persistent pause state, focus pause on the logo region, visible keyboard focus, and retained reduced-motion presentation.
- Test result: baseline regression failed; keyboard pause, persistence, resume and reduced-motion checks pass.
- Current status: Fixed locally.

### BUG-004 — catalogue card duration label conflates study roadmap with live course duration

- Severity: Low.
- Affected URL: `/courses/#catalogue`.
- Affected file: `frontend/src/learning/CourseShowcase.tsx`.
- Reproduction: inspect static course cards beneath mentor-led course marketing and compare with a course detail page.
- Expected: describe the 30-day self-guided roadmap as a roadmap; live batch duration must come from a confirmed schedule.
- Actual: a hardcoded “30 days” badge appears as an unqualified course duration. Detail pages already distinguish the roadmap and live course schedule.
- Root cause: ambiguous card copy, not a demonstrated wrong module count.
- Evidence: static card badge versus the existing `CourseLearning.tsx` explanation.
- Fix implementation: static card badge now reads “30-day roadmap”; admin-managed durations are unchanged.
- Test result: browser regression failed before and passes after; all 43 catalogue destinations remain available.
- Current status: Fixed locally. Real paid batch schedules still require owner data.

## Reported observations not confirmed as technical defects

| Observation | Evidence / disposition |
|---|---|
| Duplicate counters | Visual animated value is `aria-hidden`; one final value is exposed using existing `.sr-only` styling. DOM text duplication alone is not an accessibility defect. Browser verification still required. |
| Placement duplicates | Twelve unique original student records. Animation copies are `aria-hidden` and `inert`; retain seamless animation. |
| Technology duplicates | Clone lists are `aria-hidden`; the separate missing pause control is BUG-003. |
| Campus duplicates | Seven unique original colleges. Clone group is `aria-hidden` and `inert`. |
| Wrong module counts | Details derive the count from actual module arrays, including custom courses. No verified wrong count yet. |
| Similar/overlapping course names | Aliases and related course purposes exist. Do not merge or delete courses/URLs without owner approval. |
| Generic descriptions | Editorial quality improvement; preserve factual claims and obtain reviewed course content. |
| Incomplete roadmaps | Eighteen additional roadmaps have no authored published lessons; existing UI labels missing lessons and excludes incomplete routes from indexing. Owner/editorial dependency. |
| Review/placement credibility | Public data is supplied by the site. Ownership/outcome evidence requires owner verification; no fabricated replacements. |
| Demo date/time | Both are explicitly “To Be Announced”. A confirmed schedule is needed; no date/time invented. |

## Baseline and verification ledger

| Check | Initial result / evidence |
|---|---|
| Route/model inventory | 64 frontend route declarations, 36 admin declarations, 83 model classes. `artifacts/website-audit-route-model-inventory.json`. Dynamic URLs are not implied to be fully tested. |
| Live homepage/header read | HTTP 200; 146,858 HTML bytes; correct root canonical. `nosniff`, frame and referrer policy present. |
| Content sync checks | Four pass: course roadmaps, interview index, prep content, GenAI. |
| Backend lint | `ruff check backend`: pass (independent read-only audit). |
| Frontend unit baseline | Started; `artifacts/website-audit-baseline-unit.log`; pending at initial checkpoint. |
| Frontend lint/types | Started; results pending at initial checkpoint. |
| Frontend production build | Started without source-mutating prebuild hooks; `artifacts/website-audit-baseline-build.log`; pending. |
| Admin production build | Started; pending. |
| Backend API/integration baseline | Started with isolated in-memory SQLite, test-only credentials, locmem email and external providers disabled; pending. No existing database is migrated. |
| Browser/responsive/a11y/performance | Pending. Existing installed Chrome/Playwright will be used because the browser plugin execution tool is unavailable. |
| Complete public crawl, links/schema/private indexing | Pending; distinguish local build verification from live GET checks. |
| Dependency vulnerability audit | Pending; distinguish advisories from confirmed exploitability. |

## Recommendations and coverage boundaries

- Run all relevant frontend unit tests and existing deterministic browser regressions in CI; current workflow selects only three frontend unit files and has no browser gate.
- Review HSTS and a carefully tested CSP; neither was present on the sampled homepage response. Do not deploy an untested policy that blocks payments, Google sign-in, video or embedded tools.
- Automated accessibility checks supplement manual keyboard/contrast/device checks; they cannot certify WCAG conformance alone.
- Real payments, external Google sign-in, SMTP delivery, production admin CRUD, production load tests and personal student data are not exercised by public read-only inspection. Use isolated local fixtures/test accounts and clearly report any remaining gaps.
- Measured local performance is a lab result, not field Core Web Vitals. INP needs real interaction/field samples; do not report a fabricated INP score.
- No production deployment is authorized by this audit request without a fresh approval after the concrete fixes and evidence are ready.

## Further confirmed defects and integration findings

### BUG-005 — identical lead retries create duplicate database rows

- Severity: Medium. URL: `POST /api/leads/`.
- Files: `backend/apps/leads/serializers.py`, `views.py`, `tests.py`.
- Reproduction: submit the same valid enquiry twice; baseline returns 201 twice and stores two rows.
- Expected: acknowledge a retry without a second lead or exposure of a previous contact's details.
- Actual/root cause: generic create-only endpoint has no server-side retry protection; browser local storage cannot coordinate tabs/workers.
- Evidence: isolated APIClient reproduction and failing permanent regression; a two-thread PostgreSQL test exercises the real race.
- Fix implementation: canonical accepted-field identity, a 24-hour retry window and transactional advisory lock on PostgreSQL; existing SQLite IMMEDIATE transactions serialize local writes. Different courses, modes, attribution and preferences remain distinct. Duplicate responses contain only a generic acknowledgement/flag.
- Test result: repeated and simultaneous POSTs produce one row, statuses 201/200; privacy/compatibility tests pass. Included in the independently verified final PostgreSQL suite.
- Current status: Fixed locally. A composite lead index would require a separately approved migration if production profiling establishes a need.

### BUG-006 — public API accepts unusable phone numbers

- Severity: Medium. URL: `POST /api/leads/`.
- Files: `backend/apps/leads/serializers.py`, `tests.py`.
- Reproduction: submit `phone="abc"` with otherwise valid fields; baseline stores it with 201.
- Expected: reject invalid numbers and consistently store the Indian formats already supported by public forms.
- Actual/root cause: model CharField validation alone does not enforce the frontend phone contract.
- Evidence: direct isolated endpoint reproduction and failing invalid/normalization regression cases.
- Fix implementation: accept the supported 10-digit, +91/91 and zero-prefix forms with common separators; store canonical +91 format and reject invalid values with 400.
- Test result: rejection, normalization, backwards-compatible enquiry, campaign and retry tests pass.
- Current status: Fixed locally; existing records were not rewritten.

### BUG-007 — gateway transport failures escape as HTTP 500

- Severity: Medium. URL: `POST /api/payments/create-order/` (see API route map for its registered prefix).
- Files: `backend/apps/payments/views.py`, `tests.py`.
- Reproduction: inject requests ConnectionError/Timeout at the Razorpay SDK boundary in an isolated API test.
- Expected: controlled 503 retry response and no local order row.
- Actual/root cause: handler catches SDK errors but omits the transport exceptions the SDK can propagate.
- Evidence: baseline reproduction returns 500; regression fails before repair.
- Fix implementation: catch requests transport errors using the existing unavailable-gateway response.
- Test result: both transport cases return 503, with no created order; payment regression suite passes.
- Current status: Fixed locally. No real payment or production key was used.

### BUG-008 — text contrast falls below the existing AA target

- Severity: Medium. URLs: `/courses/`, `/locations/ai-course-in-pitampura-delhi/`, `/login`.
- Files: `frontend/src/learning/course-showcase.css`, `frontend/public/free-session.css`, `frontend/src/pages/login.css`.
- Reproduction: run axe with reduced motion, popup suppressed and fonts ready.
- Expected: normal-sized text reaches 4.5:1 contrast.
- Actual/root cause: faded course counts measure 2.84/3.79:1; Delhi tags 4.02:1; login hint 3.09:1. Opacity/light foreground choices cause the failures.
- Evidence: saved baseline axe JSON includes element targets and computed foreground/background values. Transient reveal-animation findings on other pages disappeared in the stable-state check and were not called product defects.
- Fix implementation: counts inherit full foreground; Delhi tag uses the existing darker brand blue; hint uses the existing muted text token.
- Test result: automated WCAG checks pass on all ten selected templates after the fixes.
- Current status: Fixed locally; automated results are not a full accessibility certification.

### BUG-009 — brochure empty-state link relies on color alone

- Severity: Medium. URL: `/brochures/` with no published brochures.
- File: `frontend/src/community/public.css`.
- Reproduction: render the valid empty brochure dataset and run axe.
- Expected: the link is distinguishable from nearby paragraph text without relying on color alone.
- Actual/root cause: no underline and 1.88:1 contrast against surrounding text.
- Evidence: baseline `link-in-text-block` violation on `.brochure-empty > a`.
- Fix implementation: permanent underline and readable underline offset.
- Test result: the same empty-state axe check passes.
- Current status: Fixed locally.

### BUG-010 — unnecessarily heavy, unpausable robot animations

- Severity: Medium. URLs: `/`, `/courses/`, inner-page hero templates.
- Files: `RobotAnimation.tsx`, `robot-animation.css`, `PageBannerArt.tsx`, `CareerLaunch.tsx`, `CourseShowcase.tsx`, `styles/robot-banner.css`, and two new public WebP assets.
- Reproduction: record cold image requests and try to stop the looping robot using a keyboard.
- Expected: efficient delivery of the supplied artwork and a persistent stop/pause option; respect reduced-motion preferences.
- Actual/root cause: 2,584,600-byte GIF used in images and decorative CSS; native GIF playback has no implemented pause control.
- Evidence: Lighthouse attributes most initial transferred bytes to the GIF; baseline modern-source/banner-control tests fail. Native asset inspection finds 112 frames and a 6,000ms loop.
- Fix implementation: 1,536,614-byte animated WebP (40.5% smaller), original GIF fallback, 29,002-byte still, explicit pause/resume and reduced-motion sources. The homepage image starts from the still and activates animation only within 100px of the viewport. CSS banner sources also use the optimized asset. Dimensions, frame count, loop duration and supplied visual identity remain.
- Test result: the no-offscreen-download regression failed before and passes after; media budgets cap animation at 1.6MB and still at 40KB. Modern-source, motion-control and reduced-motion checks pass. The 100px gate applies to WebP-capable browsers; the legacy GIF fallback retains native lazy loading. Lighthouse results are recorded below.
- Current status: Fixed locally; real Safari/iPhone responsiveness is checked with WebKit emulation, not physical hardware.

### BUG-011 — course hero image box loses its aspect ratio at 1024px

- Severity: Low. URL: `/courses/` at 1024px.
- File: `frontend/src/styles/robot-banner.css`.
- Reproduction: measure the image box in the existing campus/course browser test at 1024px.
- Expected: 760:800 ratio while shrinking to the available column width.
- Actual/root cause: global banner override forces 400px height while allowing width to shrink; observed box 339.73×400 rather than the intrinsic ratio. `object-fit` preserves the image pixels but leaves unnecessary letterboxing.
- Evidence: failing pre-fix browser ratio assertion and fresh computed-style measurement.
- Fix implementation: retain width/max-height limits and let height follow the intrinsic ratio.
- Test result: the 1024px regression and final responsive suite pass.
- Current status: Fixed locally.

### BUG-012 — staff note edits can erase the new demo preference

- Severity: Medium (integration finding in the newly added scheduling flow).
- URL: staff `PATCH /api/admin/leads/<id>/` followed by a public retry.
- Files: `backend/apps/adminpanel/views.py`, `tests.py`.
- Reproduction: request a demo date/time, replace or clear staff notes, then retry the identical demo request.
- Expected: the stored learner preference survives ordinary staff commentary edits and retry deduplication still works.
- Actual/root cause: initial implementation shares an editable notes field; a generic replacement erases its generated first line.
- Evidence: independent review reproduced three failing replacement/edit/clear subcases before repair.
- Fix implementation: preserve the generated scheduling line; staff can replace or clear commentary after it. The generic note editor intentionally cannot change the system scheduling line.
- Test result: replacement, round-trip, attempted metadata modification, clearing and ordinary non-demo note tests pass; final complete PostgreSQL suite passes.
- Current status: Fixed locally without a schema change.

### BUG-013 — stale and incomplete automated checks produce misleading verdicts

- Severity: Low (test infrastructure). URLs: local test server only.
- Files: related-article unit test, existing public browser specs, route sweep helper, two audit configs, CI workflow.
- Reproduction: run the previously unexecuted full frontend unit/browser suites and block the JS entry in the original device smoke test.
- Expected: test current public contracts and fail when a prerendered page never hydrates.
- Actual/root causes: static-only course test rejects three real Django-seeded custom courses; old selectors ambiguously match header/footer or three Campus regions; old expectations target `/dashboard`, omit Certificates, require outdated banner artwork/heading hierarchy or three tablet columns despite the current sidebar design. Long navigation is interrupted by a promotional timer. A render-only smoke test passes with its app script blocked.
- Evidence: preserved initial 59/60 unit result, intermediate 96/115 browser result, exact strict-locator/contract errors, and isolated blocked-entry probe. No valid course or URL was deleted to make tests green.
- Fix implementation: source-backed union of static/seeded course identities; exact/scoped locators; current route/header/layout contracts; explicit new demo payload field; suppress only the unrelated promotional timer during the 43-course traversal; assert actual course sections and module counts; require real header interaction on devices and retain app console/error checks. CI now runs all unit tests plus browser/device gates.
- Test result: 64 unit tests and 117 public browser tests pass; four-device checks are recorded in the ledger. Native WebKit placard-icon warnings were independently reproduced in a blank video element with the app removed; only that exact engine signature is filtered.
- Current status: Fixed locally. The separate strict nine-blog redirect checks remain enabled and unresolved as BUG-015.

### BUG-014 — desktop navigation violates the repository's 16px readability contract

- Severity: Low. URLs: public shells, fine-pointer desktop widths.
- File: `frontend/src/components/header.css`.
- Reproduction: run the existing desktop navigation regression; computed text size is 14.5px (14px at the narrower desktop rule).
- Expected: the repository test's 16px minimum with a single row and no overflow.
- Actual/root cause: base and desktop-breakpoint CSS override the intended size. This is a repository/readability requirement, not a claim that WCAG mandates 16px.
- Evidence: pre-fix computed-style failure in `redesign.spec.ts`.
- Fix implementation: 16px base and narrower desktop rules, preserving existing spacing/drawer behavior.
- Test result: desktop row, keyboard, overflow and device regressions pass.
- Current status: Fixed locally.

### BUG-015 — live blog publication/redirect state differs from the existing merge contract

- Severity: Medium. Affected URLs: nine old blog URLs listed in `seo/check-urls-report.csv` and migration `backend/apps/content/migrations/0020_merge_cannibalizing_blog_clusters.py`.
- Affected files: existing migration and `seo/check-urls.mjs`; no audit implementation change to either.
- Reproduction: run the existing read-only live URL checker.
- Expected: the nine existing merge mappings return single-hop 301s to their intended published counterparts.
- Actual: all nine source articles still return 200. The checker records 18 flags (two flags per URL), not 18 distinct bugs.
- Root cause: unverified production state. An unapplied/skipped migration or later republication could explain it; published articles are served before redirect lookup. Public GETs alone cannot distinguish these causes.
- Evidence: 307 sitemap URLs, 473 redirect probes, seven missing-page probes, eight retired-store probes and six private-page probes checked. Only these nine redirect mappings fail; 464 redirect probes return single-hop 301. The migration/checker existed in the baseline and are supported by merge behavior tests, so their expectations were not deleted to obtain a pass.
- Fix implementation: none applied to production. First inspect migration/publication state read-only, prepare a publication/content backup and review the exact nine target mappings. Any merge/unpublication or production migration requires the owner's explicit approval under this task.
- Test result: live check remains nonzero for this documented drift; sitemap status/canonical/noindex, missing-page, retired-store and private indexing checks pass.
- Current status: Blocked on production state access and explicit migration/publication approval. Do not deploy blindly: normal deployment runs pending migrations, and migration 0020 has a no-op reverse.

### BUG-016 — throttled mobile LCP target remains unmet

- Severity: Medium. Affected URL: `/` under the documented Lighthouse default mobile simulation.
- Affected files: existing `frontend/src/main.tsx`, homepage composition and critical-style/prerender pipeline. No speculative hydration rewrite applied.
- Reproduction: three interleaved cold runs for unchanged/current builds, Lighthouse 13.6, identical default mobile simulated throttling.
- Expected: requested LCP <=2,500ms and CLS <=0.1; field INP <=200ms needs real usage data.
- Actual: final median simulated LCP 4,016.64ms (range 3,858.07–4,069.28), baseline 3,931.03ms (3,848.41–3,993.20). Ranges overlap; do not claim an LCP improvement. Median CLS is 0.00424 for both.
- Root cause/evidence: the confirmed offscreen transfer problem is repaired. Remaining profile shows script evaluation/style/layout work. A diagnostic run blocking the app entry yielded LCP 2,874ms: client boot contributes but is not the whole cause. Disabling functionality is not a fix. Precise attribution and a validated first-viewport rendering strategy still need work; observed loopback paint timings are not interchangeable with simulated/field CWV.
- Fix implementation: retain verified format/viewport/pause work because initial transfer falls deterministically from 3,085,296 to 531,554 bytes (82.77%). No claim that this meets the LCP target. No React/SSR architecture rewrite without the user's required approval.
- Test result: viewport regression fails before/passes after; functional checks remain green. All measured runs, including the unsuccessful format-only LCP experiment, are preserved. Field INP and production percentiles remain unverified.
- Current status: Open; the proposed rendering/hydration/CSS phase in `AI.md` needs an owner decision under the original major-architecture approval rule. Do not declare production readiness on this LCP result.

### BUG-017 — robots login block prevents reading the existing noindex

- Severity: Medium. Affected URL: `/login`.
- Affected file: `frontend/public/robots.txt`.
- Reproduction: synchronize the concurrent `132eb59` robots rules into the built output and run `npm run validate:seo`.
- Expected: authentication remains excluded from indexing through its existing noindex; crawlers may fetch it to read that directive.
- Actual: the new `Disallow: /login` prevents crawling. The existing validator exits 1: `/login must be crawlable so noindex can be read`.
- Root cause: the parallel commit adds a robots block to a page already excluded by noindex; robots exclusion prevents reading page directives.
- Evidence: `artifacts/website-audit/robots-red.log`; this arrived after the earlier full content/SEO validation. It is not attributed to the original baseline.
- Fix implementation: remove only `Disallow: /login`; preserve the other concurrent robots rules, day-brief rel change and management command. No publication command or migration was run.
- Test result: the existing permanent SEO regression fails before and passes after; 208 sitemap pages, the lastmod ledger, robots consistency and GenAI SEO checks pass. No new test duplicating that existing contract was necessary.
- Current status: Fixed locally; `artifacts/website-audit/robots-green.log` retains the final validation.

## Requested demo scheduling behavior

Owner clarification: “date time next day ka dena ya jab wo bole”. The form defaults to tomorrow using `Asia/Kolkata`, supports a later chosen date and optional IST time, rejects stale/invalid choices, saves the preference in existing lead notes, shows it in acknowledgement, and states that the team confirms availability. Enrollment enquiries do not acquire demo fields. No paid-course duration, available slot or guaranteed booking is fabricated. Fixed-clock tests cover the India/UTC day boundary, month/year rollover and leap day; browser and backend persistence/validation tests pass.

## Final verification ledger

| Layer | Fresh result | Scope / evidence |
|---|---|---|
| Backend baseline | 573 run: 565 passed, 8 Docker-only skips | SQLite before application changes, baseline `6497b3c`. |
| Final backend | 573 run: 565 passed, 8 Docker-only skips; exit 0 | Independently rerun on disposable PostgreSQL 18.3; production uses 16. Includes real concurrent retry test, staff-note protection, auth/permissions/CRUD and outbox fixtures. |
| Backend source-count change | 14 old tests removed by concurrent cleanup; net14 audit test cases added | HEAD advanced externally to `1e970f3`, then `132eb59`; audit preserves both commits. Equal totals do not mean identical test inventories. |
| Frontend unit | 64 passed; exit 0 | Eleven test files. Baseline 59 passed/1 failed; new date tests plus corrected source-backed course identity contract. |
| Builds/types | Frontend production/SSR/prerender and admin build exit 0 | 1,612 prerendered routes; existing nonblocking bundle/import warnings remain. |
| Public browser suite | 117 passed; exit 0 | Forms/retry, Google mock linking, account sessions/logout, all 43 catalogue destinations, menus, media, responsive layouts, keyboard and ten axe templates. |
| Device suite | 28 passed; exit 0 | Seven public templates × desktop Chrome, tablet Chrome, Android Chrome and iPhone WebKit; real disclosure interactions prove client boot. Emulated devices, not physical phones. |
| Full phone/desktop route sweep | 274 checks, zero findings; exit 0 | 137 public/catalogue/program/interview/location routes at 390px and1440px; real section hierarchy/module-count consistency; empty CMS/API fixtures. |
| SEO/content validation | Exit 0 | All sync checks, 1,078 imported notes, GenAI/roadmap examples, metadata/schema/canonicals/sitemap/robots/links and 19 location pages. |
| Built local assets | 380 unique asset paths; zero missing | Parsed all 1,615 physical built HTML files, including shell/home files; excludes runtime `/media` and API resources. |
| Live public URLs | Documented BUG-015 remains | 307 sitemap URLs pass status/canonical/index checks; nine merge redirects need production review. No live form submissions. |
| External anchors | 98 reachable of 107 checked; nine blocked/inconclusive | Public links in built HTML, HEAD with GET confirmation of Kaggle's misleading HEAD 404. No remaining confirmed missing URL from this check. JSON-rendered note/reference links are not implied to be exhaustively tested. |
| Dependencies | npm installs/audits report zero advisories; pip-audit 54 packages, zero known vulnerabilities/skips | Includes installed test/audit tools; advisory cleanliness is not proof of exploit absence. |
| Security | Existing fail-closed settings, owner/staff access checks, JWT rotation, CSRF/origin defenses and upload validation inspected/tested | No credentials or private student records accessed or printed. HSTS/CSP remain hardening recommendations. |
| Lighthouse / CWV | Controlled medians: transfer3.09MB→0.53MB; LCP3.93s→4.02s; CLS0.00424 both; TBT59.5ms→24.5ms | Three interleaved cold runs each. Score ranges86–89 vs87–88 overlap; no conclusive score/LCP win. BUG-016 remains open. TBT is not INP. |

The initial report text is retained at `artifacts/website-audit/initial-report-checkpoint.md`. Raw final logs, snapshots, the audit-only rollback patch, source backup and measured results are retained under `artifacts/website-audit/`; see the final handoff section of `AI.md` for rollback instructions. Latest-head robots rules were synchronized for a separate SEO validation rerun; this exposed BUG-017, fixed by removing only the login block, with all SEO checks then passing; the concurrent one-off content-merge command was not invoked. Application changes remain local; no audit deployment, production migration, course deletion or URL merge has occurred.

## Remaining content, environment and operational boundaries

- Eighteen additional roadmaps have no published authored lessons. The rendered content audit scores 1,568 learning/course pages and reports four disagreements with its own rendered-text heuristic; the source-based eligibility checker deliberately treats GenAI overview hubs separately and excludes a borderline lesson. These are review items, not four confirmed accidental-indexing bugs. Do not mass-index placeholders or create filler to meet a score.
- Paid course schedules/durations, the three personal LinkedIn replacements, claim evidence and new authored lessons need owner/editorial material. The institute links are now honest and the 30-day plan is labelled accurately.
- Later frames of the supplied robot artwork contain embedded program-duration labels. Their accuracy needs owner confirmation; supplied artwork was preserved rather than inventing replacements.
- Live SMTP delivery, real Google account exchange, real payment processing, production private/admin CRUD, physical-device behavior, production API/query profiling and staging load tests are unverified. Existing isolated tests exercise their public contracts and mocked external failures. No authorized staging target/production test accounts were supplied; intrusive production tests were not substituted.
- Eight opt-in Docker code-sandbox tests require a functioning isolated Docker runtime; they were skipped explicitly, not counted as passes.
- A future deployment must review pending migrations and take a database/content backup before approval, especially BUG-015. No new migration is introduced by these fixes. Source rollback instructions and an audit-only patch are retained with the evidence; existing user account-menu work must remain.
- Reference criteria: [W3C pause/stop/hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide), [W3C label in name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name). The automated suite supplements manual accessibility review and does not certify all WCAG 2.2 AA criteria.
