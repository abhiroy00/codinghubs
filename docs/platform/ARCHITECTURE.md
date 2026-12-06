# Coding Hub platform — architecture (Phase 0)

This document covers the system architecture, high-level design, low-level design and security architecture. The [PRD](PRD.md) lists the requirements and the [database schema](DATABASE_SCHEMA.md) the data model.

## 1. Decisions

| Decision | Choice | Reason |
| --- | --- | --- |
| Architecture | Keep the Django/DRF modular monolith. Add Django apps per domain. | It already runs production with 18 apps. One deployable unit suits the team and the single instance. |
| Frontend | Keep React with **TypeScript** and Vite in `frontend/`, `lms/` and `admin-panel/` | The brief lists JavaScript. The existing clients are TypeScript, which is a superset; rewriting them would break working code. |
| Mobile | Keep the Expo app in `mobile/` | Already ships the learner journey on Android and iOS. |
| Charts | Chart.js (MIT) in the admin panel and LMS | Free and small. |
| Staff workspace | Extend `admin-panel/` for every non-student role | One sign-in and one place for staff, as requested. |
| Student workspace | `/lms/` web portal and the mobile app | Already serves My Learning, classes, payments and certificates. |
| Database | PostgreSQL 16 (already in production) | Constraints, transactions and indexes. |
| Background work | Existing Compose worker profiles running management-command loops | No Redis or Celery cost on the 1 GB instance. Revisit when scaled out. |
| Code execution | Separate worker host running the existing Docker runner, polling a queue table | Untrusted code never runs on the web host. |
| AI | None in platform features | Requirement. Existing AI features are switched off by flags. |

## 2. System architecture

```mermaid
flowchart TB
  subgraph Clients
    W[Public website and student web<br/>frontend/ + lms/ at /lms/]
    M[Mobile app<br/>Expo, Android and iOS]
    P[Admin panel<br/>admin-panel/: admin, instructor, mentor,<br/>placement officer, organization admin]
  end
  subgraph EC2[Existing EC2 instance, Docker Compose]
    N[Nginx: static build, TLS, proxy]
    D[Django + DRF on Gunicorn<br/>modular monolith]
    WK[Worker profiles<br/>notifications, jobs, newsletter, learning]
    DB[(PostgreSQL 16)]
    FS[(Media volume)]
  end
  subgraph Runner[Separate execution host, needs approval]
    R[Practice runner<br/>polls queued submissions]
    C[Docker sandboxes<br/>no network, CPU, memory, time limits]
  end
  EXT1[Razorpay]
  EXT2[SMTP or SES]
  EXT3[Expo push]
  EXT4[YouTube unlisted video]
  W & M & P --> N --> D
  D --> DB
  D --> FS
  WK --> DB
  WK --> EXT2 & EXT3
  D --> EXT1
  R -->|HTTPS, runner token| D
  R --> C
  W & M -.embed.-> EXT4
```

The runner calls an internal API with its own token to claim a queued submission and post a verdict. It never receives database credentials. If the runner host is not approved, practice runs in no-run mode: students write code, read editorials and see sample tests, but submissions are not judged.

## 3. High-level design

### 3.1 Django apps

| App | Status | Responsibility |
| --- | --- | --- |
| `accounts` | Extend | Users, sessions, roles from groups, shared **AuditLog**, **StudentProfile**, password reset, verification |
| `organizations` | New | Organizations, members, organization-scoped access |
| `courses`, `payments`, `enrollments` | Extend | Commerce catalog, orders, enrollment; add coupons, invoices, refunds, expiry, gateway interface |
| `learning` | Extend | Course structure, lessons, progress, video series; add lesson files, reviews, course instructors, completion rules |
| `assessments` | New | Question bank, tests, attempts, responses, batch assignments, grading |
| `practice` | New | Coding problems, test cases, submissions, daily challenge, contests, leaderboards. Reuses `studio` problems and runner. |
| `projects` | New, reuses `shop.Project` | Project assignments, milestones, submissions, reviews, portfolio |
| `batches` | Extend | Sessions, attendance, reminders; add recordings, resources, feedback |
| `community` | New | Boards, threads, posts, votes, reports, study groups, announcements |
| `certificates` | Extend | Types, templates, eligibility, QR codes |
| `careers` | New, reuses `jobs`, `tutors` | Resumes, interview question sets, mock interview slots and evaluations, companies, applications, placement |
| `engagement` | New | XP rules and transactions, badges, streaks, leaderboards |
| `notifications` | New, generalizes `batches` notifications | One notification model, preferences, delivery channels |
| `reports` | New | Read-only aggregates, CSV and PDF exports |
| `foundation` | Keep | Health and schema |
| `aicoach`, AI parts of `studio` | Disable | Flags off, links removed, data kept |

Apps talk to each other through service functions, not through each other's views. Cross-app events (completion, grading, issue) call `engagement` and `notifications` services inside the same transaction or immediately after commit.

### 3.2 Clients

| Client | Sections |
| --- | --- |
| `lms/` (student web) | Dashboard, My Learning, course player, practice, tests, assignments, projects, classes, community, certificates, career centre, payments, profile |
| `mobile/` | The same learner sections, added after each web module is stable |
| `admin-panel/` | Role-aware navigation: users and roles, organizations, courses and lessons, batches and attendance, question bank and tests, assignments and grading, practice problems, projects, community moderation, certificates, careers and placement, payments, content, analytics, audit log |

### 3.3 Sign-in flow

```mermaid
sequenceDiagram
  actor S as Student
  actor T as Staff or instructor
  participant Web as Website /login
  participant LMS as /lms/
  participant AP as Admin panel /login
  participant API as Django API
  S->>Web: username and password
  Web->>API: POST /api/auth/login/
  API-->>Web: browser session
  Web->>LMS: redirect
  T->>AP: username and password
  AP->>API: POST /api/admin/login/ (one endpoint for every staff role)
  API-->>AP: staff JWT pair and role list
  AP->>AP: show only that role's sections
```

Phase 1 merged the staff and educator logins into this one panel login. The old educator token endpoint still answers for compatibility; the panel no longer calls it. A student account cannot open the panel. Mobile uses the same student login with JWT.

## 4. Low-level design

### 4.1 Permissions

- `accounts.roles.user_roles(user)` returns roles from superuser, staff flags, groups and organization membership.
- DRF permission classes per role: `IsPlatformAdmin`, `IsInstructorFor(course|batch)`, `IsMentorFor(student)`, `IsPlacementOfficer`, `IsOrganizationAdmin(org)`.
- Querysets are scoped in `get_queryset` (for example, instructors only see batches where they are the trainer or a co-instructor; organization admins only see members of their organization). Object access outside the scope returns 404.
- Admin panel navigation is built from the role list returned at sign-in. The server still enforces every request.

### 4.2 Assessment engine

- `Question` has a type (`mcq`, `msq`, `true_false`, `fill_blank`, `short`, `long`, `coding`, `sql`), marks, negative marks, topic, difficulty and an explanation. Options are `QuestionOption` rows with `is_correct`.
- `Test` has sections, a duration, availability window, attempt limit, and shuffle settings. `TestQuestion` fixes which questions and marks appear.
- Starting an attempt stores the shuffled question and option order in `TestAttempt.layout`. Answer keys are never sent before the attempt is submitted and results are released.
- The server stores `deadline = started_at + duration`. Answers after the deadline are rejected. Submission is final and idempotent.
- Objective answers are scored on submit. Short, long, coding and SQL answers are queued for manual or runner evaluation. Results are released per test setting.
- `AttemptEvent` logs focus loss, tab switches and reconnects as information for reviewers, not as proof of cheating.

### 4.3 Practice runner

1. Student submits code → `PracticeSubmission(status=queued)`. Limit: 3 pending runs per user and a throttle.
2. The runner claims the oldest queued submission through `POST /api/internal/runner/claim/` (runner token, row lock with `SKIP LOCKED`).
3. For each test case it runs the existing sandbox (`--network=none`, read-only root, `--cpus=0.5`, `--memory=128m`, PID, file and output limits, wall-clock timeout) with the language image.
4. It posts per-test verdicts, runtime and peak memory. The API stores the result and awards XP for a first accepted submission.
5. Hidden test inputs and outputs never leave the server except to the runner.

SQL problems run against a disposable SQLite or PostgreSQL container with a read-only fixture schema.

### 4.4 Gamification

- `XPRule(event, points, daily_cap, is_active)` is editable by admins.
- Services call `engagement.award(user, event, source)` which writes an `XPTransaction` with a unique `(user, event, source)` key so repeats do not double-count.
- Streaks are calculated from dated activity, not stored counters. Leaderboards are aggregated queries with indexes on `(created_at, user)`.

### 4.5 Notifications

`notifications.notify(user, kind, title, body, link, channels)` writes an in-app record and queues email or push when the user's preference allows. Essential messages (payment, password, schedule changes) ignore opt-out for in-app delivery. The class reminder worker becomes one producer of this service.

### 4.6 Files

Uploads (lesson files, resumes, submissions, offer letters) go to the media volume through validated model fields: extension and content-type allowlist, size limit, randomized names, private storage, and short-lived signed download links like the existing certificate and project downloads. Move to S3 only with cost approval.

### 4.7 Certificates

Each certificate type has an eligibility check (course completion rule, series completion, project grade, internship approval). Issue happens automatically when configured, or through admin approval. PDFs add a QR code that links to the public verification page. Existing codes and verification URLs stay valid.

## 5. Security architecture

| Area | Control |
| --- | --- |
| Passwords | Django PBKDF2 hashing, validators, rate-limited login and reset |
| Sessions | Browser session for the student site; JWT with rotation and blacklist for mobile and the admin panel (existing) |
| Authorization | Server-side role checks and object scoping on every endpoint; organization isolation in querysets |
| Input | DRF serializers, model validation, database constraints |
| Uploads | Allowlisted types, size limits, private storage, signed links, no execution |
| Web | CSRF for session requests, XSS-safe rendering, CSP on file and runner pages, HSTS at the gateway |
| Rate limits | DRF throttles per scope (login, submissions, runs, posts, reports) |
| Code execution | Separate host, no network, resource limits, non-root, read-only, runner token, no database access |
| Secrets | AWS SSM Parameter Store in production, `.env` locally; never in source |
| Audit | Shared `AuditLog` for role changes, grades, publication, enrollment, payments, certificates, placement decisions |
| Backups | Existing pre-deploy database backup in `infra/backup.sh`; add scheduled daily backup with retention (see roadmap) |
| Privacy | Organization data isolation; public pages show only what a learner chooses to publish (portfolio, certificate initials) |

## 6. Search visibility

Public pages are server-rendered or prerendered with metadata and structured data from shared helpers, listed in sitemaps by type, and checked in CI. Private pages send `noindex` and never include restricted content in HTML. The admin panel provides SEO fields and checks for every public content type. Details are in the [SEO plan](SEO_PLAN.md).

## 7. Capacity

Production is one t3.micro instance (2 vCPU burstable, 1 GB RAM, 2 GB swap) running PostgreSQL, Django, Nginx and workers. New modules add database load but no new long-running processes, except the runner. Before a public contest or a large partner cohort, measure memory and CPU on staging. The [roadmap](DEVELOPMENT_ROADMAP.md#cost-plan) lists the upgrade options and costs.
