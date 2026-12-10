# Mobile LMS content parity — 8 December 2026

## Automatic content updates

The mobile app reads the same live catalog, curriculum, lesson, video-series and progress APIs as the web LMS. No content is copied into a mobile-only database. The current compact blue Explore UI and separate My progress page remain in place.

`mobile/src/learning-sync.ts` configures catalog, curriculum and enrollment query prefixes to check for updates every 60 seconds while observed and foregrounded. They also refetch on mount and foreground even when the 30-second cache is still fresh. `mobile/app/_layout.tsx` initializes foreground state and continues forwarding AppState changes to the query focus manager. After an error, polling backs off to five minutes so transient network failures can recover automatically, returning to one minute after success. Manual, mount and foreground refresh remain available. Existing authentication and cache clearing on logout are preserved.

Lesson and series queries refetch on mount without adding timers to lesson editors, quizzes, notes or video progress. Newly published lessons appear in the refreshed course outline and fetch their published content when opened. Playlists fetch on reopening and continue receiving the server's latest series in normal watch-progress responses. Current reader/playback refresh behavior otherwise remains unchanged.

Course covers are shared through the course catalog and video-series APIs. Staff can upload or replace a course thumbnail from Admin → Learning platform → Video series; the LMS and app use that image for course cards and every lesson row in the series. Existing YouTube-backed series fall back to YouTube thumbnails. The native app and web portal therefore pick up new covers through their normal catalog and playlist refresh, without a mobile store release.

Active courses created in Admin → Courses load from the public `/courses/custom/` endpoint into Explore, and open their live server-rendered course page in the app's WebView. Video series from Admin → Learning platform → Video series flow through the shared `/learning/courses/` catalog and playlist APIs after publication. Coding Hubs website destinations linked from LMS resources and course pricing also open in that WebView. WebView caching is disabled so page loads retrieve current site content. Navigation stays inside the `codinghubs.in` origin; links to other domains open outside the app.

The block-renderer table is checked against the shared `Block['type']` union, and question-group labels are checked against all question-array fields in the shared `LessonPart` type. Extending these shared types without native support fails type checking. A runtime fallback retains available text for an unknown block instead of attempting to render an undefined component. Completely new formats or product features still require native implementation and an app update; this is content synchronization, not autonomous future code generation.

`npm test` runs the mobile regressions, and `.github/workflows/ci.yml` now includes them between the existing typecheck and native export steps. This CI change runs remotely after the changes are pushed; it has only been validated locally here. Four synchronization tests exercise replacing a fresh cached catalog with a newly published course, fetching a new lesson on foreground, the one-minute/background/error polling policy and exclusion of editable/playback/profile/payment queries from polling.

Fresh verification: TypeScript and **28 mobile tests passed**. Android (1,333 modules) and iOS (1,338 modules) exports passed. Workflow YAML parsed, with typecheck → tests → native exports retained in order. The Android development bundle returned HTTP 200 with the synchronization configuration and renderer table; compact Explore remains in place, and Expo Go was reloaded. Logs are `/tmp/codinghubs-mobile-autosync-{tests,android,ios}.log`.

A fresh read-only public API audit on the same day returned **7 courses, 10 published videos and 0 published written lessons**. All seven curriculum publication counts matched the catalog. The Python playlist requires authentication, so its episodes and real-device playback were not verified through this anonymous audit. No publication, account or production data was changed. The audit result is `/tmp/codinghubs-mobile-autosync-live.json`. These counts supersede the earlier snapshot below and are not hardcoded in the app.

## Objective and observed gaps

Make the existing Android/iOS student app expose the same published learning content as `/lms/`, preserving the restored custom mobile dashboard and existing learner access controls.

Both clients already use the same Django API. No content database copy, enrollment grant, publication action or separate mobile catalog is needed. An earlier read-only production snapshot found **8 active courses, 25 published videos and 0 published written lessons**: Python had 10 videos and Web Development had 15. All eight public curriculum responses agreed with that catalog's published-lesson counts. The later automatic-sync audit above records the current public snapshot; neither set of counts is hardcoded in the app.

The native reader previously discarded assessment question categories and self-assessment prompts. Course overview omitted outcomes, prerequisites, project briefs, research references and a route to the video series. Notes, bookmarks and course learning evidence were absent. The YouTube player did not seek to the saved position on readiness or expose player errors. An empty video-series object could hide an available written lesson on an enrollment card.

## Implementation

- **Home and catalog:** Home's LMS learning-library card lists published video/written courses and links to all catalog courses. It uses live counts, offers direct playback and preserves the existing header, streak, resume and statistics UI. Catalog titles open the same accessible primary study destination as web; course details retain access to all metadata and written content. Manual refresh and stale-query refresh on screen focus expose newly published material without an app rebuild.
- **Course overview:** full summary, skills, effort/level, outcomes, prerequisites, project deliverables, research sources, module objectives and planned/published chapter concepts. Published video counts lead directly to the playlist. Restricted courses retain enrollment messaging and server-controlled access. Video-only courses do not display an irrelevant written-mastery summary.
- **Lesson reader:** shared web API types prevent silent field omissions. All four learning parts render text, editable code, expected output, videos/transcripts/captions links and diagrams. All seven question categories (beginner, technical, scenarios, advanced, design, interview and tasks), full answers and self-assessment prompts are included. Existing quizzes, assignment submission/history, educator feedback and lesson mentor remain. Outcomes, prerequisites, previous/next lesson navigation, private notes and bookmarks are available.
- **Diagrams:** reuse the existing approved definitions from `frontend/src/learning/diagrams.ts`; native step controls present the objective, formula, explanations, limitations and references. The existing web visual lab remains available for the full spatial/mathematical simulations. `mobile/metro.config.js` registers that shared source directory for Metro; teaching content is not duplicated.
- **Video:** the same ordered-series endpoint and progress endpoint remain authoritative. Series resume from saved watch time, retain locked episodes, report sequential progress and advance to the next unlocked video. Reports are serialized and a late response cannot change a newer manual selection. Retry/error/fallback UI handles unavailable embeds; the fallback explicitly says that external watching does not record app progress. Hidden screens stop their YouTube embed. The shared native wrapper also supports YouTube links in lesson media blocks, alongside the existing direct HTTPS native player.
- **Progress:** native mutations preserve the existing version/authorization checks. Reading stays available when loading saved progress fails, while edits are disabled until progress loads. Notes use field-specific patches, preserve unsaved edits during refresh, and obey the 20,000-character API limit. Updated progress invalidates enrollment, dashboard and learning-summary caches. Logout retains the existing cache/token cleanup.

No backend, web-LMS, dependency, pricing or authorization changes are introduced by this task. Existing uncommitted mobile redesign work is preserved. New published LMS data is read dynamically, subject to the student's normal permissions. No unpublished lesson was promoted or fabricated.

## Files

Updated:

- `mobile/app/(student)/(tabs)/index.tsx`, `catalog.tsx`, `courses.tsx`
- `mobile/app/(student)/course/[course].tsx`
- `mobile/app/(student)/lesson/[course]/[lesson].tsx`
- `mobile/app/(student)/series/[course].tsx`
- `mobile/src/learning.ts`, `EnrollmentCard.tsx`, `LessonAssessment.tsx`, `video-player.ts`

Added:

- `mobile/src/LmsLibrary.tsx`, `LearningEvidence.tsx`, `LessonNotes.tsx`, `LessonPartContent.tsx`, `YouTubePlayer.tsx`
- `mobile/src/course-navigation.ts`, `lesson-content.ts`, `use-learning-refresh.ts`
- `mobile/metro.config.js`
- `mobile/tests/lms-content.test.mjs`, `video-player.test.mjs`
- This report

## Verification

- Regression first: the original YouTube-page tests reproduced missing saved-position seek, missing embed-error handling and acceptance of an unsafe video ID. The sequential-watch guard already passed.
- `npm --prefix mobile run typecheck`: passed.
- `node --experimental-strip-types --test mobile/tests/*.test.mjs`: **15 tests passed**, including the three preserved showcase-model checks. Covers study destinations, access gating, empty-video fallback, locked/removal/late-report behavior, all question groups, the backend pilot's **31 full written Q&As**, five MCQs and four reflection prompts, YouTube URL parsing/navigation/message validation, resume, errors and watch guards. Node's pre-existing package module-type warning remains.
- `npm run bundle:android -- --max-workers 2` and `npm run bundle:ios -- --max-workers 2`: passed, producing Hermes bundles with the shared definitions.
- Android and iOS development bundles returned HTTP 200 through the running Expo server after registering the shared definitions. Before configuration, Metro reproduced an external-folder resolution failure; registration and a cache-cleared restart fixed it.
- **42 backend contract tests passed** on disposable SQLite: video-series authorization/unlock/watch/certificates, course catalog/access, published lesson boundaries and assessments. The local checkout has no collected admin staticfiles manifest, so this run uses Django's plain `StaticFilesStorage` only inside test settings. Production storage/settings are unchanged.
- Public production catalog/curriculum counts were checked read-only for all eight courses. No authenticated production mutations were performed. Detailed logs and a backup of the pre-existing mobile edits are retained under ignored `artifacts/mobile-content-parity/`.

## Device acceptance

The Expo server remains available to the connected Android phone. Reload Expo Go, then use **Explore → course details → Watch video series**, or the menu's **My progress** learning library. Confirm the correct playlist counts, actual YouTube playback/fullscreen, saved-position resume, locked-episode rules, next episode and certificates with a permitted account. Log out and use a second account to verify isolation. Check catalog/outline updates after publishing permitted staging content, foreground/background transitions and recovery from a network error.

Written content remains in preparation on production until staff publish it. Use an authorized staging course with a published lesson to exercise all four parts, Q&A expansion, native diagram steps, notes/bookmarks, quiz history, assignments/feedback and resource links. Real device playback, accessibility and these authenticated interactions require device verification; bundle and contract checks do not claim they were manually completed. Nothing was pushed or deployed by this task.
