# Coding Hub platform — product requirements (Phase 0)

Status: draft for founder review, 6 December 2026. No Phase 1 work starts until this plan is approved.

## 1. Purpose

Coding Hub School of AI needs one platform for learning, coding practice, assessment, projects, community and placement. It serves college students and working professionals in India, online and in classrooms, and supports college and corporate partners.

The platform extends the existing `codinghubs.in` system. It already runs the public site, course commerce, the Coding Hub Learn LMS (web and mobile), batches, certificates and an admin panel. This document records what exists, what is missing, and what each module must do.

## 2. Constraints

| Constraint | Consequence |
| --- | --- |
| Additional development and operating budget is INR 0 | Use the existing AWS instance, open-source software and free tiers. Every recurring cost needs founder approval first. |
| No AI-powered platform features | No LLM APIs, AI tutors, AI interviewers, AI resume tools, AI feedback or AI recommendations. AI, ML, GenAI and Agentic AI remain available as normal courses. |
| Preserve working modules and data | Extend existing Django apps and React clients. Disable features through flags instead of deleting data. |
| Simple sign-in | Students sign in on the website and use `/lms/`. Staff, instructors, mentors, placement officers and partner administrators sign in once on the admin panel. The panel shows each person only their own role's sections. |
| Untrusted code never runs on the web server | Coding practice uses a separate, isolated execution worker or stays in no-run mode. |

### Existing AI features affected by the exclusion

These exist today and conflict with the new requirement. The plan disables and hides them behind settings and keeps their records. Deleting records is a separate decision.

| Existing feature | Location | Proposed action | Conventional replacement |
| --- | --- | --- | --- |
| Resume analyzer, job matcher, answer evaluation, AI mock interview | `backend/apps/aicoach`, `/ai/*` routes, Gemini and Groq settings | Disable endpoints and remove links | Template resume builder, rule-based job filters, human mock interviews |
| AI interviewer in Interview Studio | `backend/apps/studio`, `STUDIO_AI_*` settings | Disable AI turns; keep the problem library and editor | Coding practice and human mock interviews |
| Lesson AI Mentor | `backend/apps/learning/mentor.py` | External generation is already off. Rename the excerpt finder to **Search this lesson**, or remove it | Instructor-led doubt threads in Community |

## 3. Roles

Roles extend the existing group-based policy in `apps/accounts/roles.py`. Assigning a role never grants access by itself. Every API checks permissions on the server and scopes records to the person's courses, batches or organization.

| Role | Signs in on | Scope |
| --- | --- | --- |
| Super Admin | Admin panel | Everything, including roles, settings and audit logs (Django superuser) |
| Admin | Admin panel | Operations: users, courses, batches, enrollment, payments, certificates, content, reports |
| Instructor / Faculty | Admin panel | Assigned courses and batches: content, sessions, attendance, tests, assignments, grading, discussions |
| Mentor | Admin panel | Assigned students: project reviews, mock interviews, doubt threads |
| Placement Officer | Admin panel | Companies, jobs, applications, interview rounds, offers, placement reports |
| Organization Admin (college or corporate partner) | Admin panel | Their organization's learners, batches, progress and reports only |
| Student | Website and `/lms/`, mobile app | Their own learning, practice, career and community records |

## 4. Feature inventory and gaps

Legend: **Built** works in production code. **Partial** exists but misses required behavior. **New** does not exist.

### 4.1 Student experience

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Dashboard (courses, completion, classes, certificates, notifications) | Partial | `/lms/` My Learning, Classes, Certificates (web and mobile) | Streaks, daily goals, pending assignments, upcoming tests, activity feed, achievements, calendar |
| Profile | Partial | Name and contact on `/lms/profile` | Photo, education, skills, experience, GitHub, LinkedIn and portfolio links, resume upload, career interests |
| My Learning | Partial | Enrollment list, progress, resume lesson | Completed, pending and saved courses, history, course reviews |
| Course player | Partial | Lesson player with parts, references, notes, bookmarks, quiz, assignment, video blocks; video series with resume and certificate | Downloadable files per lesson, lesson discussion, instructor card, playback speed in lesson video |
| Learning resources | Partial | Lesson references, project guides with downloads (`apps/shop`) | Per-lesson files (PDF, PPT, code), validated uploads |

### 4.2 Course management

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Course → Module → Chapter → Lesson | Built | `LearningCourse`, `Module`, `Chapter`, `Concept` | — |
| Video, notes, quiz, assignment per lesson | Built | Lesson content parts, video blocks, video series | Lesson files |
| Free and paid, enrollment, access control | Built | `requires_enrollment`, commerce mapping, eligible enrollments, Razorpay checkout | Coupons applied at checkout |
| Reviewed publishing workflow | Built | Draft, review, verified claims, publication | Simpler path for non-editorial courses |
| Instructor assignment | Partial | `Batch.trainer`, Educators group | Course-level instructors |
| Reviews and ratings | New | — | Verified-enrollment reviews with moderation |
| Completion rules, expiration | Partial | Lesson completion rules, series completion | Configurable course completion rule, enrollment expiry |
| Scheduling | Partial | Batch sessions | Course start dates and release schedule |

### 4.3 Coding practice

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Problem library with difficulty, topics, companies | Partial | `studio.Problem` (kind, difficulty, topics, companies, examples, starters, tests, hints) | Public practice catalog, filters, editorials, saved problems |
| Isolated execution | Partial | `studio/runner.py`: Docker with no network, read-only, 0.5 CPU, 128 MB, PID and file limits. Python and JavaScript. Off by default (`STUDIO_EXECUTION_ENABLED`). | A separate worker host, Java, C, C++ and SQL images, judging against hidden tests, runtime and memory reporting |
| Editor | Partial | Interview Studio editor | Practice editor with syntax highlighting, custom input, output panel |
| Daily challenge, contests, leaderboard, streaks | New | — | All |

### 4.4 Assessments and assignments

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Lesson quiz with scoring and history | Built | Lesson quiz, `QuizAttempt` | — |
| Question bank and exam engine | New | — | Question types, tests, sections, timing, negative marking, randomization, scheduling, attempt limits, tab-switch logs, results |
| Lesson assignments with review | Built | `AssignmentSubmission`, `AssignmentReview`, educator review queue | — |
| Batch assignments with deadlines, groups, files, resubmission | New | — | All |

### 4.5 Projects, live classes, community

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Project library | Partial | `shop.Project`, `ProjectGuide`, downloadable assets | Assign to students or batches, milestones, submissions, mentor review, grades, portfolio, public showcase |
| Live classes, timetable, attendance | Built | `batches` (sessions, rosters, attendance, timed join links, reminders, email and Expo push) | Recordings, session resources, session feedback, missed-class view for students |
| Discussion forum | New | — | Boards by course, batch and topic, answers, votes, accepted answers, reports, moderation, study groups, announcements |

### 4.6 Certificates and career

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Certificate ID, PDF, public verification, approval, revocation, history | Built | `apps/certificates` | QR code on the PDF, certificate types, templates, eligibility rules per type |
| Resume builder | New | — (AI resume analyzer to be disabled) | Template resume builder with versions and PDF export |
| Interview question bank | Partial | `courses.CourseQuestion`, interview prep pages, admin Interview Questions | HR and company-wise sets, preparation roadmaps |
| Human mock interviews | Partial | `tutors.Tutor`, `TutorBooking` (request form) | Mentor availability slots, booking, evaluation form, feedback history |
| Job portal | Partial | `jobs.Job` listings with deadlines and external application links | Companies, in-platform applications, tracking, saved jobs, alerts |
| Placement management | New | — | Placement profiles, eligibility, rounds, shortlisting, offers, joining, reports |

### 4.7 Operations

| Requirement | Status | Existing implementation | Gap |
| --- | --- | --- | --- |
| Admin panel | Partial | Leads, offers, certificates, enrollments, batches, educators, orders, users, courses, jobs, content, projects, tutors, learning editor, reviews | Role-aware navigation, analytics, new modules |
| Payments | Partial | Razorpay `Order`, webhooks, payment history | Invoices, coupons at checkout, refund records, gateway abstraction |
| Organizations (B2B) | New | — | Organizations, administrators, bulk enrollment, isolated reports |
| Notifications | Partial | Class notifications (in-app, email, Expo push) | Shared notification service for all events and preferences |
| Gamification | New | — | Configurable XP rules, badges, streaks, leaderboards |
| Analytics and exports | Partial | Admin stats endpoint, lead export | Student, faculty and admin dashboards with charts, CSV and PDF export |
| Audit logs | Partial | `CertificateEvent`, `shop.AuditLog`, `studio.AdminAudit`, Django admin log | One shared audit log for sensitive actions |

## 5. User journeys

```mermaid
flowchart LR
  subgraph Student
    A[Browse catalog] --> B[Course detail]
    B -->|free| D[Enrolled]
    B -->|paid| C[Checkout and payment confirmation] --> D
    D --> E[My Learning] --> F[Lesson or video series]
    F --> G[Quiz, assignment, practice]
    G --> H[Progress and XP]
    H --> I[Completion rule met] --> J[Certificate]
    J --> K[Career centre: resume, mock interview, jobs]
  end
```

```mermaid
flowchart LR
  subgraph Instructor
    A[Sign in on admin panel] --> B[My courses and batches]
    B --> C[Schedule session] --> D[Mark attendance]
    B --> E[Create test or assignment] --> F[Grade and give feedback]
    B --> G[Answer discussions]
    B --> H[Batch performance report]
  end
```

```mermaid
flowchart LR
  subgraph Placement
    A[Placement officer adds company and job] --> B[Eligible students apply]
    B --> C[Shortlist] --> D[Interview rounds] --> E[Offer and joining status]
    E --> F[Placement report]
  end
```

```mermaid
flowchart LR
  subgraph Partner
    A[Admin creates organization] --> B[Organization admin bulk-enrolls learners]
    B --> C[Organization batch with instructor]
    C --> D[Attendance, tests, progress]
    D --> E[Organization reports and certificates]
  end
```

## 6. Non-functional requirements

- Mobile-first, accessible UI that follows the existing [design system](../coding-hub-learn-design-system.md). Every screen has loading, empty, error and success states. No inactive buttons.
- Server-side permission checks with object scoping, database constraints, transactions and audit records for sensitive actions.
- Pagination on every list. Indexed foreign keys and filter fields.
- Validated uploads with type and size limits. Private files use short-lived signed links.
- Tests for each module; existing suites must keep passing.
- SEO is part of every public page: server-rendered content, unique title and description, structured data, image alt text, public preview videos with `VideoObject`, sitemaps, and `noindex` for private pages. See the [SEO plan](SEO_PLAN.md).
- Production must stay within the current single-instance capacity, or a cost-approved change must be made first (see the [roadmap](DEVELOPMENT_ROADMAP.md#cost-plan)).

## 7. Out of scope

AI-powered features listed in the brief, paid AI APIs, foolproof browser proctoring, WhatsApp delivery (optional later, paid), and any paid service without founder approval.
