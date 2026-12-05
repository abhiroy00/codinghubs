# Coding Hub Learn product foundation

Phase 1 architecture baseline. Routes, fields, and services marked proposed describe implementation work for later phases.

## Product requirements

Coding Hub Learn serves students and working professionals through online and offline training. The MVP connects course discovery and enrollment to a signed-in learning dashboard, published lessons, assessments, and durable progress. Staff publish reviewed content and manage enrollments. Educators work with assigned cohorts. Students use the same account and learning records on web and mobile.

| Journey | Acceptance criteria |
| --- | --- |
| Discover and enroll | A visitor browses the public catalog and uses existing checkout. Enrollment becomes usable after server verification or an authorized staff grant. |
| My Learning and resume | A signed-in student sees their enrollments, opens an available published lesson, and resumes their own progress across devices. Unmapped enrollments remain visible with a clear availability message. |
| Study and assess | A student reads lessons, submits quizzes and assignments, and sees server-calculated completion and review outcomes. |
| Publish and teach | Authorized staff review and publish a lesson. Educators see and review work for their assigned cohorts under explicit permissions. |
| Hybrid delivery | Staff allocate enrollment to a batch. Educators see timetables and record attendance per session. |

Pilot one explicitly mapped existing course in development or staging using a published lesson and test enrollments. Select the actual records after checking publication and entitlement status in staging. Live classes, certificates, AI mentoring, and app-store distribution follow in their scheduled phases.

## High-level design

Keep a single Django/DRF backend and PostgreSQL database. The public website and SEO pages stay in `frontend/`. The React/Vite student portal in `lms/` is planned at `/lms/` on the same origin. The existing `admin-panel/` serves staff and will gain scoped educator views. The Expo student app in `mobile/` uses the same HTTPS API. Django owns the authorization and progress rules. Nginx handles browser routing and proxies API requests.

Reuse course catalog and checkout, Django accounts and enrollments, academy curriculum and publication, quiz grading, assignment review, and progress summaries. Keep the existing document worker for PDF processing. Introduce Redis and Celery when a concrete background job needs them. Defer paid infrastructure and record recurring costs and migration options before approving any new provider.

## Roles and permissions

| Actor | Allowed scope |
| --- | --- |
| Visitor | Public catalog and explicitly public lessons or previews |
| Student | Own profile, enrollments, grades and progress. Enrolled content requires an eligible enrollment for the explicitly mapped course. |
| Educator | Assigned batches and their enrolled students. Content changes and reviews require the corresponding permission. |
| Content editor or reviewer | Explicit Django permissions for authoring, draft preview, review or publication |
| Operations administrator | Explicit permissions for enrollment, batch, attendance and payment operations, with audit records for sensitive mutations |

Scope querysets and writes to the authenticated actor. Apply the same access decision to lesson JSON, SSR, resources, progress, quizzes and submissions. Deny draft access outside authorized staff preview. Determine staff preview permissions independently of student enrollment. Maintain the public visibility of existing published academy material. New restricted lessons must be excluded from public snapshots, sitemap and public caches. Serve personal and restricted responses with private, no-store caching.

## Data model and low-level design

```mermaid
erDiagram
    USER ||--o{ ENROLLMENT : owns
    COURSE ||--o{ ENROLLMENT : grants
    PAYMENT_ORDER o|--o| ENROLLMENT : funds
    COURSE o|--o| LEARNING_COURSE : "proposed explicit mapping"
    LEARNING_COURSE o|--o{ MODULE : contains
    MODULE ||--o{ CHAPTER : contains
    CHAPTER ||--o{ CONCEPT : contains
    USER ||--o{ PROGRESS : owns
    CONCEPT ||--o{ PROGRESS : tracks
    CONCEPT ||--o{ QUIZ_ATTEMPT : assesses
    CONCEPT ||--o{ ASSIGNMENT_SUBMISSION : receives
```

- `courses.Course` owns the sale and `learning.LearningCourse` owns curriculum. For the pilot, add a proposed nullable one-to-one mapping from the learning course to the commerce course. Keep both IDs and slugs stable. Existing rows remain unmapped until staff verify their correspondence. Assess a many-to-many mapping only if product requirements introduce bundles.
- Enrollment is unique per user and commerce course. Reuse verified checkout and authorized manual grants. Define and test access after a refund, cancellation or revocation before enabling paid content. An orderless enrollment needs verified grant provenance for a paid pilot. The existing serializer's `payment_status` value for an orderless enrollment is insufficient as an authorization decision.
- Add explicit access levels for future restricted lessons, with existing public content retaining public access. Evaluate eligible enrollment and published version on the server. Keep draft preview under current staff permission checks.
- Reuse academy progress keyed by user and concept. Use the most recently updated eligible, current-version progress record for resume, with a stable ordering for ties. Fall back to the first accessible published lesson in curriculum order. If none exists, present the availability state. Preserve current summary definitions and label their denominator. Keep legacy interview day and roadmap records separate.
- Batch, educator assignment, session and attendance are proposed Phase 6 entities. A batch belongs to a commerce course, a session belongs to a batch, and attendance is unique per session and eligible participant. Model batch membership separately from the entitlement to study so transfers preserve lesson progress.

## API blueprint

| Endpoint | Scope and behavior |
| --- | --- |
| Existing `POST /api/auth/login/`, `POST /api/auth/refresh/`, `GET /api/auth/me/` | Shared account and JWT entry points. Define refresh revocation and logout in Phase 4 before protected pilot release. Use secure native storage on mobile. Set the browser session approach in Phase 4. |
| Existing `GET /api/enrollments/me/` | Lists the signed-in student's own enrollments. Preserve its response for existing dashboard callers. |
| Proposed `GET /api/lms/v1/my-learning/` | Paginated enrollment list. Each row includes enrollment ID, commerce course slug and title, nullable learning course slug, availability, nullable resume lesson slug, and completion counts derived from the academy. Include unmapped enrollments, with null resume and counts. |
| Existing `GET /api/learning/curriculum/?course=…` and `GET /api/learning/concepts/{slug}/?course=…` | Curriculum and published lesson. Use shared entitlement rules when restricted lessons are introduced. |
| Existing `GET /api/learning/summary/?course=…` and `PATCH /api/learning/concepts/{slug}/progress/` | Server-derived overview and learner-scoped update. Stale lesson version returns 409. |

Document new operations in OpenAPI before the client integration. Use JSON, ISO 8601 timestamps, explicit nullable fields, stable pagination order and a consistent validation error schema for the new namespace. Use 401 for missing or invalid authentication and 404 for inaccessible restricted resources so their existence is not disclosed. Preserve existing endpoint contracts during rollout.

## Planned project structure and deployment

| Directory | Initial layout |
| --- | --- |
| `lms/src/` | `app/` for routing and providers, `features/my-learning/` for dashboard and resume, `api/` for the shared API contract, and `components/` for reused UI patterns |
| `mobile/` | `app/` for Expo Router, `src/features/` for student flows, `src/api/` for TanStack Query integration, and `src/auth/` for native token storage |
| `backend/apps/` | Extend existing `accounts`, `enrollments`, and `learning` domains. Keep reusable entitlement and resume logic in the relevant domain services. |

Rehearse schema changes in staging PostgreSQL. Add nullable schema first, configure the pilot mapping through a reviewed staff action, and enable pilot navigation after API and routing checks. Extend existing CI to test and build new clients when scaffolded. Serve the production student web build through existing Nginx and retain current public paths. Roll back by disabling pilot entry and reverting the deployment while keeping additive schema and student progress. Test mobile on devices before planning store release.

## Verification and handoff

For pilot acceptance, use two student accounts and one authorized staff account in staging. Verify anonymous preview, enrollment isolation, unmapped and refunded cases, draft permissions, no private content through direct URL or SSR, stale lesson version handling, and identical resume state on web and mobile. Recheck the existing dashboard, checkout, and public academy deep links.

Phase 2 can design My Learning, lesson resume and progress states against this blueprint. Open implementation decisions are which published course to map, approved refund/revocation rules, and staging test data. This phase defines the product and architecture. The app folders remain placeholders.
