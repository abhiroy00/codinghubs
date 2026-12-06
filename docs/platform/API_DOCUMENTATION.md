# Coding Hub platform — API architecture (Phase 0)

All APIs are Django REST Framework endpoints under `/api/`. The running schema is served at `/api/schema/` (OpenAPI). This document lists the namespaces, the conventions and the planned endpoints. Each phase documents its endpoints in its module guide and the OpenAPI schema.

## Conventions

- JSON over HTTPS. Students use the browser session (web) or JWT (mobile). The admin panel uses its own JWT pair.
- Lists are paginated (`?page=`, 25 per page unless stated) and accept documented filters only.
- Errors: `400` with field messages, `401` not signed in, `403` signed in without permission, `404` for records outside the caller's scope, `409` for version conflicts, `429` when throttled.
- Writes that can be retried carry a `request_key` (UUID) and are idempotent.
- Private responses send `Cache-Control: private, no-store`.
- Staff endpoints live under `/api/admin/` and check role and scope on every request.

## Existing namespaces (kept)

| Prefix | Purpose |
| --- | --- |
| `/api/auth/` | Login, register, logout, refresh, profile, password reset, Google sign-in |
| `/api/courses/` | Commerce catalog, roadmaps, brochures |
| `/api/payments/`, `/api/enrollments/` | Razorpay checkout and webhooks, enrollment, payment history |
| `/api/learning/` | Learning catalog, curriculum, lessons, progress, quizzes, submissions, video series |
| `/api/lms/v1/` | My Learning, batches, timetable, classes, attendance rosters, notifications |
| `/api/certificates/` | Learner certificates, applications, download links, verification |
| `/api/studio/v1/` | Interview Studio sessions and runs (AI turns to be disabled) |
| `/api/jobs/`, `/api/tutors/`, `/api/gigs/` | Job listings, tutor directory and booking requests, gigs |
| `/api/admin/` | Admin panel endpoints (login, stats, users, leads, campaigns, enrollments, orders, learning, batches, certificates, content, projects, studio) |
| `/api/ai/` | AI coach — returns 404 while `AI_FEATURES_ENABLED` is off (default) |

## Planned endpoints by phase

### Phase 1 — foundation

| Method and path | Who | Purpose |
| --- | --- | --- |
| `POST /api/admin/login/` | Staff roles | **Built.** One admin panel sign-in with `identifier` (email or username) and `password`; returns tokens and `roles`. Students receive the same 401 as a wrong password. |
| `GET /api/lms/v1/workspace/` | Staff roles | **Built.** Existing workspace identity, now with `id` and `roles` (`super_admin`, `admin`, `instructor`, `mentor`, `placement_officer`). Used instead of a separate `/api/admin/me/`. |
| `GET, PATCH /api/auth/profile/student/` | Student | **Built.** Own career profile: headline, city, about, education (up to 10), experience (up to 15), skills (30), career interests (10), GitHub, LinkedIn and portfolio HTTPS links |
| `GET, POST, DELETE /api/auth/profile/student/photo/` | Student | **Built.** Multipart `file`: JPG, PNG or WebP up to 3 MB, re-encoded to a 512 px square JPEG without metadata. `GET` returns the image to its owner only. |
| `GET, POST, DELETE /api/auth/profile/student/resume/` | Student | **Built.** Multipart `file`: real, unencrypted PDF up to 5 MB and 10 pages. `GET` downloads it as an attachment to its owner only. Uploads are limited to 20 per hour. |
| `GET /api/admin/users/?role=` | Admin | **Built.** Rows include `roles`; filter by role |
| `PUT /api/admin/users/{id}/roles/` | Super Admin | **Built.** Body `{"roles": [...]}` from `admin`, `instructor`, `mentor`, `placement_officer`. Refuses own account and superusers. Audited. |
| `GET, POST /api/admin/organizations/`, `GET, PATCH /{id}/` | Admin; organization admin read-only | **Built.** Organizations with member counts. Organization admins see only active organizations they administer; others return 404. Create and edit are Admin only. Audited. |
| `GET, POST /api/admin/organizations/{id}/members/`, `DELETE /{id}/members/{member}/` | Admin, organization admin | **Built.** Add an existing account by email or username. Organization admins add and remove learners only. Audited. |
| `POST /api/admin/organizations/{id}/members/import/` | Admin, organization admin | **Built.** Multipart `file` (CSV, UTF-8, up to 1,000 rows and 1 MB) with columns `email`, `first_name`, `last_name`, `role`, `course`. Returns a per-row preview; send `apply=true` to apply. Any row error blocks the whole import. New accounts get no usable password. `role=admin` and `course` (grants orderless LMS access) are Admin only. Audited. |
| `GET /api/admin/audit-log/?q=&action=` | Super Admin | **Built.** Paginated audit entries |

### Phase 2 — core LMS

| Method and path | Who | Purpose |
| --- | --- | --- |
| `GET /api/lms/v1/dashboard/` | Student | Courses, completion, next classes, pending work, streak, notifications |
| `GET, POST /api/learning/concepts/{slug}/resources/` | Student read, instructor write | Lesson files with signed download links |
| `GET, POST /api/learning/courses/{slug}/reviews/` | Enrolled student | Course reviews |
| `GET /api/admin/instructor/courses/`, `/students/`, `/progress/` | Instructor | Assigned courses, students and progress |

### Phase 3 — assessments

| Method and path | Who | Purpose |
| --- | --- | --- |
| `/api/admin/question-banks/`, `/api/admin/questions/` | Instructor, admin | Question bank CRUD and CSV import |
| `/api/admin/tests/`, `/api/admin/tests/{id}/results/` | Instructor, admin | Tests, schedule, results, manual grading |
| `GET /api/lms/v1/tests/` | Student | Available and past tests |
| `POST /api/lms/v1/tests/{id}/attempts/` | Student | Start an attempt (server deadline, shuffled layout) |
| `PUT /api/lms/v1/attempts/{id}/responses/{question}/` | Student | Save an answer before the deadline |
| `POST /api/lms/v1/attempts/{id}/events/` | Student | Tab-switch and focus events |
| `POST /api/lms/v1/attempts/{id}/submit/` | Student | Final submission |
| `/api/admin/assignments/`, `/api/lms/v1/assignments/`, `/submissions/` | Both | Batch assignments, submissions, grades, resubmission |
| `GET /api/lms/v1/attendance/` | Student | Own attendance by batch and session |

### Phase 4 — practice and projects

| Method and path | Who | Purpose |
| --- | --- | --- |
| `GET /api/practice/problems/` | Everyone | Filters: difficulty, topic, company, status, saved |
| `GET /api/practice/problems/{slug}/` | Everyone | Statement, sample tests, editorial after solve or release |
| `POST /api/practice/problems/{slug}/submissions/` | Student | Queue a run or submission |
| `GET /api/practice/submissions/` | Student | History with verdict, runtime, memory |
| `GET /api/practice/daily/`, `/contests/`, `/leaderboard/` | Everyone | Daily challenge, contests, rankings |
| `POST /api/internal/runner/claim/`, `/runner/{id}/result/` | Runner token only | Claim queued work and post verdicts |
| `/api/lms/v1/projects/`, `/api/admin/projects/assignments/`, `/reviews/` | Both | Project assignment, submission, review, portfolio |

### Phase 5 — live learning, community, engagement

| Method and path | Who | Purpose |
| --- | --- | --- |
| `/api/lms/v1/sessions/{id}/feedback/`, `/resources/` | Student | Session feedback and resources |
| `/api/community/boards/`, `/threads/`, `/posts/`, `/votes/`, `/reports/` | Signed-in users | Forum |
| `/api/admin/community/moderation/` | Instructor, admin | Hide, restore, resolve reports |
| `/api/notifications/`, `/api/notifications/preferences/` | Signed-in users | Inbox and channel preferences |
| `/api/engagement/me/`, `/leaderboards/`, `/api/admin/xp-rules/`, `/badges/` | Both | XP, badges, streaks, rules |

### Phase 6 — certificates and career

| Method and path | Who | Purpose |
| --- | --- | --- |
| `/api/admin/certificate-templates/` | Admin | Templates per certificate type |
| `/api/careers/resumes/`, `/resumes/{id}/versions/`, `/pdf/` | Student | Template resume builder |
| `/api/careers/questions/` | Everyone | Interview question bank |
| `/api/careers/mock-slots/`, `/mock-interviews/` | Student, mentor | Slots, bookings, evaluations |
| `/api/careers/jobs/{slug}/applications/`, `/api/careers/applications/` | Student | Apply and track |
| `/api/admin/placement/companies/`, `/applications/`, `/rounds/`, `/offers/`, `/reports/` | Placement officer | Placement management |

### Phase 7 — business operations

| Method and path | Who | Purpose |
| --- | --- | --- |
| `/api/admin/coupons/`, `POST /api/payments/coupons/validate/` | Admin, student | Coupons |
| `/api/admin/invoices/`, `/api/payments/invoices/{id}/pdf/` | Admin, student | Invoices |
| `/api/admin/refunds/` | Admin | Refund records (audited) |
| `/api/admin/reports/{report}/?format=csv` | Admin, instructor, organization admin | Scoped analytics and exports |
