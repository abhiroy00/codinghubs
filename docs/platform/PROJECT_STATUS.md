# Coding Hub platform — project status

Last updated: 6 December 2026.

## Current phase

**Phase 1 — foundation: in progress.** Phase 0 was approved on 6 December 2026 with its recommended defaults (AI features switched off, TypeScript kept, one staff sign-in).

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
| Admin panel SEO report and metadata helpers | Implemented locally. The existing frontend CI validation covers sitemap, metadata and indexing. |

Checks for the work so far: 633 backend tests pass (9 skipped), ruff clean, no missing migrations; 69 web tests pass; admin panel type-check and build pass; mobile type-check and Android and iOS bundle exports pass. Browser checks on the local demo database: super admin, mentor, instructor and student sign-in paths; role change and its audit entry; profile photo and resume upload, link validation, save and reload at desktop and phone widths; organization creation, CSV preview with row errors, import, member roles and the organization admin's scoped view on a phone width. The mobile Career profile screen has not been run on a device yet.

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

- Live release `cd5ad56` on https://codinghubs.in, one EC2 t3.micro with Docker Compose and PostgreSQL 16.
- Live learning catalog: 8 courses, 0 published lessons, 0 commerce mappings.

## Built but not yet released (local working tree)

| Work | State |
| --- | --- |
| Phase 16 pilot readiness in Django admin, pilot rehearsal test, post-launch guide | Tests pass; uncommitted |
| Video series: ordered YouTube videos, sequential unlock, server-checked watch progress, automatic certificate (backend, web, mobile) | 609 backend tests, 69 web tests pass; Android and iOS bundles export; real-device check pending; uncommitted |

## Open decisions

1. Choose the Phase 4 execution option: no-run mode first, an in-house runner machine, or a paid EC2 worker.
2. Confirm that free and preview videos are published on YouTube as Public for search, while paid series videos stay Unlisted.
3. Approve committing and releasing the local Phase 16 and video series work.

## Known issues

- Learning library links and course metadata use the correct arrows and separators in the release candidate.
- Some LMS pages open scrolled slightly down on desktop.
- Mobile dependency audit: 3 moderate findings in the Expo fingerprint chain.
- Razorpay test-mode capture, staging email and Expo push delivery, and real-device checks are still pending from earlier phases.
