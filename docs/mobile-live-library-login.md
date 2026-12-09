# Live LMS content and concise mobile login

## Objective and decisions

The founder requested all existing LMS content in the mobile app and a quieter, classic login with less text. Scope is the existing native student client and its local preview configuration. Existing user data, API permissions, publication, payments and authentication contracts are preserved.

The main preview issue was `EXPO_PUBLIC_DEMO_LOGIN=1`: that mode intentionally replaces the real API with one in-memory sample classroom. The ignored `.env.local` now sets this public flag to `0`; other configuration is preserved. Expo was restarted with its cache cleared. Real LMS username/password login is now shown. The optional isolated demo remains available if deliberately enabled and is always excluded from production authentication.

No course database is copied. The existing shared API already supplies the full course catalog, curriculum, ordered videos, four lesson parts, code examples, diagrams, Q&A, transcripts, references, quizzes/history, assignments/feedback, notes/bookmarks, mentor and progress. Classes, notifications, payments and career profile also already use the shared student endpoints.

## Changes

- `mobile/src/LoginShell.tsx`, `mobile/app/login.tsx`, `mobile/src/DemoLogin.tsx`: centered, scrollable login card; one title and one short supporting line; no large welcome icon, slogans, duplicate form heading or promotional copy. Production login keeps username/password, registration, recovery, disabled/pending/error states and keyboard submission. Optional sample login retains its contact/method choices with a concise disclosure.
- `mobile/src/LmsLibrary.tsx`, `mobile/app/(student)/(tabs)/courses.tsx`: My Learning defaults to **All content**; **My courses** keeps personal enrollments. Library shows every catalog course, including curriculum-only roadmaps, real aggregate counts, Videos/Lessons filters, direct watch/read actions and full course details/resources. No four-card or published-only cutoff is applied here. Existing authorization and sequential video unlocks remain server-controlled. Pull/header refresh checks both enrollments and the active catalog; library refresh remains available independently.
- `mobile/app/(student)/resources.tsx`, student layout, drawer and Home: add a discoverable Learning resources destination for the existing web LMS's Visual Lab, Interview prep, Projects, Jobs & internships and Newsletter links. These open on codinghubs.in in the browser, as indicated in the interface; they are not new native implementations of those separate website sections.
- `mobile/app/(student)/certificates.tsx`: add the existing `/courses/certificates/` roadmap records alongside institute certificates; display institute issue dates and verification links; provide Apply/Verify entry points. Both sources have independent pending/error/empty states and refresh. Existing signed institute PDF-link validation is preserved. Roadmap certificate viewing opens the existing website destination and can require a browser sign-in.
- `mobile/src/demo-session.ts`, demo regression: optional sample mode returns an empty roadmap certificate list rather than an unsupported-action error. It still never falls through to live production requests.

## Verification

- A fresh read-only production audit found **7 active courses, 11 published videos and 0 published written lessons**. All seven curriculum published counts matched their catalog records, including Python's 10 videos and SQL & Database Engineering's one video. These counts are observed data, not constants in the app. Planned written concepts remain marked in preparation until staff publish them.
- The anonymous playlist request returned **401**, confirming the existing student-login boundary. No production credentials were requested or used and no learner data, enrollment or publication was changed.
- `npm --prefix mobile run typecheck`: passed.
- `node --experimental-strip-types --test mobile/tests/*.test.mjs`: **33 tests passed**, including catalog filtering/access, content navigation, learning sync, native lesson content, video resume/reporting and demo isolation. Existing tests already cover inclusion of curriculum-only and restricted courses in the complete catalog and filters. The demo regression now also checks the roadmap certificate response.
- `npm --prefix mobile run bundle:android` and `npm --prefix mobile run bundle:ios`: passed.
- `git diff --check`: passed.
- The connected vivo V2025 in Expo Go mounted **AccountLogin** and **LoginShell**, with **Sign in**, **Username**, **Password** and the shorter supporting copy. No JavaScript exceptions appeared in the native inspector observation window. Entered credentials were not read or altered.

Logs and the public audit are in `/tmp/codinghubs-mobile-live-{tests,android,ios}.log` and `/tmp/codinghubs-mobile-live-audit.json`. A source/test backup is `/tmp/codinghubs-before-live-library.zip`. No dependency, backend, paid service, push or production deployment was added.

Authenticated live playback, private certificates, cross-device progress, recovery, keyboard and large-text visual behavior still require a permitted student account/device walkthrough. Builds, public catalog checks and the native login observation do not establish those authenticated journeys. New published courses/content of supported types continue to appear through the existing refresh policy.
