# Coding Hub platform — project status

Last updated: 11 December 2026.

## Current phase

**Phase 1 — foundation: deployed and smoke-checked, enrolled pilot pending.** Phase 0 was approved on 6 December 2026 with its recommended defaults (AI features switched off, TypeScript kept, one staff sign-in).

| Phase 1 task | State |
| --- | --- |
| One admin panel sign-in (email or username) for every staff role | Done |
| Mentor and Placement Officer roles; role list in the workspace identity | Done |
| Role-aware panel navigation; home page for roles without staff sections | Done |
| Super Admin role management on the Users page, audited | Done |
| Shared audit log and its admin panel page | Done |
| AI features switched off by `AI_FEATURES_ENABLED` (default off): AI coach API 404, Interview Studio AI turns 503 without a provider call, lesson answer generation off, `/ai/*` pages redirect to `/interview/`, lesson tool renamed **Search this lesson** | Done |
| Student profile (education, skills, links, photo, resume) on web (`/lms/profile`) and mobile (**Career profile** screen) | Done |
| Organizations, organization admins, batch link and bulk CSV import with preview | Done |
| Admin panel SEO: search-result preview and checks in the course and lesson editors, a site-wide **SEO report** (missing alt text, title and description lengths, thin posts, duplicate titles, expired jobs), and a CI check that every indexable page has valid JSON-LD | Done and released in `0ca648d` |

Checks for the work so far: 636 backend tests pass (9 skipped), ruff clean, no missing migrations; 69 web tests pass; admin panel type-check and build pass; mobile type-check and Android and iOS bundle exports pass. Browser checks on the local demo database: super admin, mentor, instructor and student sign-in paths; role change and its audit entry; profile photo and resume upload, link validation, save and reload at desktop and phone widths; organization creation, CSV preview with row errors, import, member roles and the organization admin's scoped view on a phone width; the SEO report and the course and lesson SEO previews. The frontend build and `npm run validate` pass with the JSON-LD check on all 249 indexable pages. The mobile Career profile screen has not been run on a device yet.

**Phase 2 — core LMS: in progress.**

| Phase 2 task | State |
| --- | --- |
| Student dashboard on `/lms/`: learning streak, weekly goal (1–7 days, set by the learner), lessons to continue, assignments awaiting review or needing resubmission, classes in the next 14 days, recent activity, certificate and unread-notice counts (`GET /api/lms/v1/dashboard/`) | Done; 642 backend tests and 69 web tests pass, production build and SEO validation pass |
| Mobile dashboard summary | Pending |
| Lesson files, course reviews, course instructors, completion rules and enrollment expiry, instructor dashboard | Pending |
| Public preview videos with `VideoObject` and a video sitemap | Waiting for the decision to publish preview videos as Public |

Streaks count local days (Asia/Kolkata) with a lesson part, quiz, assignment submission or newly watched video time, from the release of this feature onward. Earlier activity was not stored per day.

| Document | Content |
| --- | --- |
| [PRD.md](PRD.md) | Constraints, roles, feature inventory and gaps, user journeys, non-functional requirements |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Decisions, system architecture, high-level and low-level design, sign-in flow, security, capacity |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | ER diagrams for existing and proposed entities, migration rules |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Conventions, existing namespaces, planned endpoints by phase |
| [SEO_PLAN.md](SEO_PLAN.md) | Indexing rules, page checklist for text, images and video, structured data by page type, admin SEO tools, SEO work per phase |
| [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) | Phase plan, estimates, first Phase 1 tasks, cost plan, risks |
| [../../DEPLOY.md](../../DEPLOY.md) | Deployment and infrastructure (existing; serves as DEPLOYMENT.md) |
| [../../README.md](../../README.md) | Local setup (existing) |

## Production

- Live release `0ca648d` on https://codinghubs.in, one EC2 t3.micro with Docker Compose and PostgreSQL 16. The portal and readiness checks passed. Six private API endpoints returned HTTP 401 without a session.
- Live learning catalog on 6 December 2026: 8 courses, 0 published lessons, 0 commerce mappings.

## Released capabilities

| Work | State |
| --- | --- |
| Phase 16 pilot readiness in Django admin, pilot rehearsal test, post-launch guide | Focused pilot test and PostgreSQL CI passed. Merged in PR #29. |
| Video series: ordered YouTube videos, sequential unlock, server-checked watch progress, automatic certificate (backend, web, mobile) | Focused tests and Android and iOS bundle exports passed. Merged in PR #29. Real-device check pending. |
| My Courses and LMS video-player refinement | Local implementation: learner-scoped saved activity and course metadata in the existing My Learning API; recent-activity cards, status/search filters, grid/list layout, saved-position resume, and Previous/Next video navigation. No new model, endpoint or migration. Post-change verification: 693 backend tests pass (10 skipped), 85 frontend tests pass, TypeScript/build pass, no migration drift, and local Chrome sign-in/My Courses smoke passes. Native device check pending. Google sign-in is not authorized for the local origin; password sign-in works. |
| LMS doubt and discussion | Local implementation: learner discussion space, lesson-linked private-by-default question form, public lesson threads, assignment-scoped educator inbox, follow-ups, educator answer edits with immutable revisions, helpful votes, pins, recipient-scoped in-app notifications and a data-preserving thread migration. Mobile app and class-notification delivery are unchanged. Focused doubt API tests (11) and focused web UI tests (2) pass; TypeScript project build passes. Full-suite and PostgreSQL CI verification pending. |

The detailed route, API and migration notes for doubts are in [coding-hub-learn-doubt-discussions.md](../coding-hub-learn-doubt-discussions.md).

## Open decisions

1. Choose the Phase 4 execution option: no-run mode first, an in-house runner machine, or a paid EC2 worker.
2. Confirm that free and preview videos are published on YouTube as Public for search, while paid series videos stay Unlisted.
3. Approve the pilot lesson, select its commerce course mapping, and identify the test learner for production enrollment.

## Known issues

- Learning library links and course metadata use the correct arrows and separators in the release candidate.
- Some LMS pages open scrolled slightly down on desktop.
- Mobile dependency audit: 3 moderate findings in the Expo fingerprint chain.
- Razorpay test-mode capture, staging email and Expo push delivery, and real-device checks are still pending from earlier phases.
