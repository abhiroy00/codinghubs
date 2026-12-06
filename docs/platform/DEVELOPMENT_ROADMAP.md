# Coding Hub platform — development roadmap (Phase 0)

Each phase extends the existing system, ends with a completion report in [PROJECT_STATUS.md](PROJECT_STATUS.md) and waits for founder approval before the next one starts. Estimates assume two full-stack engineers working on this product and exclude content writing. They are planning ranges, not commitments.

## Phases

| Phase | Scope | Builds on | Estimate |
| --- | --- | --- | --- |
| 0. Audit and planning | This document set | — | Done, pending approval |
| 1. Foundation | Single admin-panel sign-in with role list; Mentor, Placement Officer and Organization Admin roles; role-aware panel navigation; student profile (education, skills, links, photo, resume); organizations and bulk CSV enrollment; shared audit log; disable AI features behind flags | `accounts`, `adminpanel`, educator workspace | 3–4 weeks |
| 2. Core LMS | Student dashboard (streak, goals, pending work, calendar); lesson files; course reviews; course instructors; course completion rules and enrollment expiry; instructor dashboard (courses, students, progress) | `learning`, `lms/`, `mobile/` | 3–4 weeks |
| 3. Learning and assessment | Question bank and import; tests with sections, timing, negative marking, randomization, attempt limits, tab-switch logs; manual grading; results and reports; batch assignments with groups, files and resubmission; student attendance view | new `assessments`, `batches` | 5–6 weeks |
| 4. Coding and projects | Practice catalog, editor, sample and hidden tests, judged submissions (Python and JavaScript first, then Java, C, C++, SQL), history, daily challenge, leaderboard; project assignments, milestones, submissions, mentor review, portfolio and showcase | `studio` problems and runner, `shop` projects | 5–7 weeks |
| 5. Live learning and community | Recordings, session resources and feedback, missed classes; forum with boards, answers, votes, accepted answers, reports, moderation, study groups, announcements; shared notification service and preferences; XP, badges, streaks, leaderboards | `batches`, class notifications | 4–5 weeks |
| 6. Certification and career | Certificate types, templates, QR codes, eligibility; template resume builder with PDF; interview question bank; mentor slots, human mock interviews and evaluations; companies, applications, rounds, offers, placement reports | `certificates`, `jobs`, `tutors`, `courses.CourseQuestion` | 5–6 weeks |
| 7. Business operations | Coupons at checkout, invoices, refund records, gateway interface around Razorpay; organization portal and reports; analytics dashboards with Chart.js; CSV and PDF exports | `payments`, `leads`, `adminpanel` | 3–4 weeks |
| 8. Quality and deployment | Full regression, security review, load check on staging, responsive and accessibility pass, scheduled backups, monitoring, documentation | CI, `DEPLOY.md` | 2–3 weeks, plus checks in every phase |

Total: roughly 30–39 weeks for two engineers. Phases 4 and 6 can run in parallel with a third engineer.

Mobile parity follows each web module in the same phase when the module is learner-facing (dashboard, tests, practice viewing, community, career). Code editing on phones is read-and-submit only; full practice is web-first.

Every phase also ships the SEO deliverables listed in the [SEO plan](SEO_PLAN.md#5-seo-work-in-each-phase). A public page is not finished until it meets the SEO checklist.

## First tasks for Phase 1

1. Add `GET /api/admin/me/` and merge staff and educator sign-in into `POST /api/admin/login/`, returning roles. Keep the old educator endpoint working until the panel no longer calls it.
2. Add role groups and permission classes for Mentor, Placement Officer and Organization Admin with scoped querysets and tests.
3. Build role-aware navigation in `admin-panel/src/AdminApp.tsx`.
4. Add `StudentProfile` with validated uploads and the profile screens in `lms/` and `mobile/`.
5. Add `organizations` with bulk CSV enrollment, organization admin scoping and audit records.
6. Add the admin panel SEO panel (fields, search-result preview, warnings) and shared metadata and structured-data helpers, with a CI check for new public routes.
7. Add `AI_FEATURES_ENABLED=false` to switch off `/api/ai/`, Interview Studio AI turns and lesson mentor generation; remove their links from the site and panel.

## Cost plan

Additional budget is INR 0. Prices below are approximate on-demand rates for the existing AWS Sydney region and must be checked in the AWS pricing calculator before any decision. Nothing is purchased or enabled without founder approval.

| Need | Free option | Paid option | Approx. recurring cost | Recommendation |
| --- | --- | --- | --- | --- |
| Code execution worker | (a) No-run mode: editor, samples and editorials, no judging. (b) An in-house computer runs the runner. It only makes outbound HTTPS calls, so no inbound port is needed. Availability depends on that machine. | Separate EC2 t4g.small or t3.small with Docker | about US$15–20 per month plus storage | Start with (a) in Phase 4. Pilot (b) with a dedicated, isolated machine. Move to EC2 after usage justifies it. |
| Production capacity | Stay on the current t3.micro; keep workers opt-in | Resize to t3.small (2 GB RAM) | about US$10 more per month | Measure memory on staging during Phase 3–4; resize only when needed. |
| Email | Existing SMTP account within its sending limits | Amazon SES | about US$0.10 per 1,000 emails | Keep existing SMTP; verify limits in staging. |
| Video | YouTube unlisted (chosen) | Signed private hosting | per-GB delivery charges | Keep YouTube. |
| File storage | Existing media volume on the 20 GB disk with size limits | S3 | a few US$ per month at low volume | Keep local storage with quotas; monitor disk. |
| Backups | Existing `infra/backup.sh` on deploy | Off-instance copies to S3 | under US$1 per month at current size | Confirm where backups are stored. Copies on the same disk do not survive instance loss; off-instance copies are strongly recommended. |
| WhatsApp | Not used | WhatsApp Business API provider | per-message charges | Leave out. |
| Monitoring | Docker health checks, deploy smoke checks, CloudWatch free tier metrics | Paid APM | — | Free tier. |

## Risks

| Risk | Mitigation |
| --- | --- |
| Single 1 GB instance runs everything | Keep workers opt-in, paginate and index, measure on staging, resize with approval |
| Scope is large for the team size | Strict phase gates; ship each module end to end before starting the next |
| Untrusted code execution | Separate host only; no-run mode until approved |
| Exam integrity | Server deadlines, randomization, attempt limits, logs; no claim of full proctoring |
| Data isolation for partners | Organization-scoped querysets with tests for cross-organization access |
| Disabling AI features changes existing pages | Flags and redirects; keep data; announce changes |
| Uncommitted local work | Commit and release the current Phase 16 and video series work before Phase 1 (see status) |
