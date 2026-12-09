# Live public LMS library with demo login

**Subsequent update:** The LMS sign-in website link was replaced with native sign-in and return-to-course navigation. Demo browsing stays available; switching to a real account unlocks only that account's authorized content inside the native player. See [native video flow](mobile-native-lms-video.md).

9 December 2026. The founder explicitly selected “Demo login rakho, real public course library dikhao”.

## Current behavior

- Courses, the Home discovery section and My Learning → All content use the full public LMS course catalog. Home deliberately shows only three rows; View all opens the complete searchable catalog.
- Titles, descriptions, categories, levels, resources, project briefs and published video/lesson counts are read from the existing `GET /api/learning/courses/?student=1` endpoint. No hardcoded production course list or duplicated video database was added.
- The catalog refresh policy remains unchanged: mount/focus/pull-to-refresh and one-minute polling while observed in the foreground, backing off to five minutes after an error.
- The existing synthetic classroom is retained internally for demo notes, quiz, projects and resume links. It is excluded from public discovery counts/results and remains reachable under My Learning → Demo classroom. Demo My Learning initially opens All content; real accounts still open their enrollments.
- Public metadata never becomes a study grant. Demo entries from the live API are explicitly marked as public previews with study access disabled. Course details explain the LMS sign-in requirement and link to the existing web LMS. Private playlists, video progress, certificates and submissions still use the original authenticated server permissions; no access-control changes were made.
- The demo Home class banner continues to open the clearly labelled sample video. It does not claim to play protected LMS videos.

## Implementation

`publicCourseCatalog()` in `mobile/src/api.ts` is a fixed anonymous GET using the existing timeout/error handling and configured API base. It sends no Authorization header, cookies, demo identifiers or request body. It cannot select another endpoint or write to production.

`public-library.ts` validates the returned metadata, preserves all published counts/order, marks anonymous access correctly and keeps demo fixtures separate. Invalid/network responses surface an error and retry; the app does not silently substitute fake live courses. Normal authenticated catalog calls remain unchanged.

Updated screens are Courses, Home, My Learning, course details, the library and project access messaging. No new dependencies, backend migration, real account creation, production publication or deployment was required.

## Verification

- TypeScript passed; all **68 mobile tests passed**.
- Five new behavior tests cover full live discovery/counts, anonymous access restrictions, removed/empty courses, invalid responses and unchanged authenticated discovery.
- The new adapter also validated the previously captured real API response: **7 courses, 11 videos, 0 written lessons**. These are historical snapshot counts, not a freshly verified live total.
- Android and iOS Expo exports passed. They are JavaScript/assets, not signed native packages.
- A fresh network check could not complete: the first Python request failed local certificate-chain validation; the subsequent normally validated HTTPS check was not executed because automatic approval review hit a usage limit. TLS verification was not disabled, and the review restriction was not bypassed. Fresh API availability and the phone's rendered list remain unverified in this pass.

Keep `EXPO_PUBLIC_DEMO_LOGIN=1` for this requested preview. Restart/reload Expo to load the new source. No real password is needed to browse public metadata. Watching protected content still requires the learner's real LMS session and any required enrollment.
