# Coding Hub Learn

Coding Hub Learn is the learning platform of Coding Hub School of AI (`codinghubs.in`). It serves college students and working professionals in India through online courses and offline classroom training. Build an original product with accessible, mobile-first interfaces. Brand colors are primary blue `#153B73`, secondary blue `#2563EB`, yellow `#F4C542`, background `#F7F9FC`, and text `#172033`.

## Repository map

| Path | Responsibility |
| --- | --- |
| `frontend/` | Existing React/Vite public website and student-facing features, including `/dashboard`, `/learn/`, and `/visual-lab/`. |
| `backend/` | Shared Django/DRF API, database models, authentication, courses, payments, and learning functionality. Start with `config/settings.py` and `requirements.txt`. |
| `admin-panel/` | Existing React/Vite staff application. Audit it for reuse before expanding admin and educator workflows. |
| `lms/` | Student LMS web portal source and design system. The frontend build serves it under `/lms/`. |
| `mobile/` | Android and iOS student app built with Expo Router and the shared Django API. |
| `infra/`, `.github/workflows/`, `DEPLOY.md` | Infrastructure, CI, and deployment. |

Read [README.md](README.md) for local setup, [docs/academy-implementation.md](docs/academy-implementation.md) for the existing academy, and [mobile/README.md](mobile/README.md) for native setup.

## Product and architecture

Read the [Phase 1 product and architecture blueprint](docs/coding-hub-learn-foundation.md) before changing course access, student routes, or shared APIs.
Use the [Phase 2 design system](docs/coding-hub-learn-design-system.md) for student, educator, and staff UI. The static component preview is in `lms/design/`.
Use the [Phase 3 backend foundation guide](docs/coding-hub-learn-backend.md) for local PostgreSQL, readiness, and the starter OpenAPI contract.
Use the [Phase 4 authentication guide](docs/coding-hub-learn-auth.md) for session rotation, recovery, role policy, and rollout requirements.
Use the [Phase 5 core LMS guide](docs/coding-hub-learn-core-lms.md) for course publication, enrollment grants, and the My Learning API.
Use the [Phase 6 hybrid batch guide](docs/coding-hub-learn-hybrid-batches.md) for allocation, timetable and attendance workflows.
Use the [Phase 7 staff workspace guide](docs/coding-hub-learn-staff-workspaces.md) for admin operations, educator sign-in and scoped assessment reviews.
Use the [Phase 8 student web guide](docs/coding-hub-learn-student-web.md) for the `/lms/` portal, media blocks and the pilot journey.
Use the [Phase 9 mobile guide](docs/coding-hub-learn-mobile.md) for native session handling, class reminders and platform verification.
Use the [Phase 10 live classes guide](docs/coding-hub-learn-live-classes.md) for provider links, join authorization and notification delivery.
Use the [Phase 11 assessments and certificates guide](docs/coding-hub-learn-assessments.md) for assessment history, educator reviews and institute certificates.
Use the [Phase 12 AI Mentor guide](docs/coding-hub-learn-ai-mentor.md) for grounded lesson help, generation controls and staging verification.
Use the [Phase 13 payments guide](docs/coding-hub-learn-payments.md) for checkout confirmation, learner payment history and staff reconciliation.
Use the [Phase 14 verification guide](docs/coding-hub-learn-verification.md) for release checks and outstanding staging validation.
Use the [Phase 15 launch guide](docs/coding-hub-learn-launch.md) for production smoke checks, pilot readiness and rollback.
Use the [Phase 16 operations guide](docs/coding-hub-learn-post-launch.md) for staff pilot triage and follow-up checks.
Use the [video series guide](docs/coding-hub-learn-video-series.md) for ordered course videos, watch progress and automatic certificates.
Use the [platform plan](docs/platform/PROJECT_STATUS.md) for the full LMS roadmap, role model, schema and current phase.

- Students should be able to discover and enroll in courses, learn from live and recorded lessons, access resources, submit assignments, take quizzes, practice coding, use an AI mentor, and track progress, attendance, and certificates. Both clients should use the shared API. Admins manage content, users, batches, enrollment, payments, and reports. Educators manage assigned courses and batches, sessions, assessments, and learner progress.
- Keep the MVP backend a Django/DRF modular monolith. Reuse existing domains and data models before adding new ones. Target PostgreSQL, Redis and Celery where appropriate, JWT authentication, and OpenAPI. Use explicit object-level permissions, database constraints, transactions, and audit records for sensitive actions. Online and offline batches share course content. Track attendance per session and keep payment records traceable and certificates verifiable.
- Use React, TypeScript and Vite for the LMS web app. The proposed web stack includes Tailwind, React Router, Axios, React Hook Form and Zod. Use React Native, Expo, TypeScript, Expo Router, TanStack Query, secure token storage, and Expo-compatible push for mobile. Check dependency compatibility and commit lockfiles when scaffolding.
- Keep AI provider-agnostic, with retrieval over approved course material, quotas, cost monitoring, and server-side secrets. Start video with existing infrastructure or a suitable free tier. Run learner code only in an isolated environment with network and resource limits, or defer execution until that is available.
- Additional development and paid marketing cash budget is INR 0. Reuse the in-house team and existing infrastructure. Prefer open source and free tiers. Document limits, recurring costs, and migration options, including self-hosting where practical. Obtain founder approval before incurring charges.

## Phase workflow

The first product phase is a read-only existing-system audit. Check Git status, dependencies, settings without exposing secrets, database configuration, deployment, reusable flows, and product gaps. Report risks, architecture recommendations, phase estimates, and first implementation tasks. Get founder approval before moving to the next product phase.

The approved brief's phase order is:

0. Existing project audit and discovery
1. Product foundation and architecture
2. UI/UX design system
3. Backend foundation
4. Authentication and roles
5. Core LMS and course management
6. Hybrid batch management
7. Admin and educator dashboards
8. Student web app
9. Student mobile app
10. Live classes and notifications
11. Assignments, assessments, and certificates
12. AI mentor
13. Payments and business operations
14. Testing, security, and performance
15. Deployment and launch
16. Post-launch improvements

For each phase, document objectives, scope, files and architecture decisions. Preserve working flows and existing data. Keep secrets in environment configuration and enforce access on the server. Run relevant tests, linting and security checks. Report actual results, manual verification, and remaining risks before requesting approval for the next phase.
