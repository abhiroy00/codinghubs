# Coding Hub Learn student web portal

Open `/lms/` to sign in, see enrolled courses, browse the catalog, open issued certificates, and update the name on the account. Existing dashboard and checkout-completion screens link to My Learning. Learners use the same account and progress as the public academy.

For a pilot, publish and map a reviewed academy course, then confirm a test enrollment. Choose **Resume lesson** from My Learning. The existing academy player presents the curriculum, resources, quiz, assignment workspace and notes while retaining the LMS route. Finish the lesson parts and pass the quiz, then return to My Learning to confirm the checkpoint. Assignment evidence and grading remain in the existing reviewed workflow.

Use a **Video** section in the learning editor for a direct HTTPS media URL, a transcript and optional HTTPS captions. The native player requests the media when used and falls back to the transcript on playback failure. Serve paid-course media from a delivery provider with appropriate URL-level access controls. If captions are hosted separately, the media and captions need compatible cross-origin headers. The portal can view certificates already issued by interview-prep. Academy certificate issuance follows the assessment and certificate phase.

The same application build serves the website and this portal. Nginx serves the SPA shell for LMS links, with noindex metadata. No separate Node service is required. Staff or production rollout still needs a reviewed pilot course, configured media sources and staging verification.

### My courses and saved activity

`GET /api/lms/v1/my-learning/` remains the source of truth for course access and progress. Its authenticated, learner-scoped records include the learning course category and effort hours when mapped, plus `last_activity_at` from that learner's current lesson progress or published-video watch reports. This is the most recent saved learning activity, not a page-view analytics record. It is `null` when no progress has been saved. The UI uses existing Coding Hubs course artwork, displays recently active courses, and keeps search, status filters and grid/list views on the same API response. Status and completion percentages are calculated from the returned lesson and video totals.

The instructor field is not currently part of the learning course model, so My Courses does not invent instructor data. No schema migration or new endpoint is needed for these fields.

### Student learning analytics

The LMS dashboard links to `/lms/analytics`, which shows active-course completion, current and longest streaks, quiz averages and highs, lesson progress, weekly consistency, weak quiz topics when at least two current-version attempts exist, and recent assessment history. Daily, weekly and monthly activity charts can be filtered to a learner-selected date range of up to 366 days. `GET /api/learning/analytics/` is authenticated and scopes lesson, video, quiz and certificate data to the signed-in learner and courses they can currently access. The same endpoint accepts `from`, `to`, and `interval=day|week|month`; `download=csv` returns a student-specific progress report with the full selected-range quiz history.

Study time counts elapsed time between server-accepted video progress reports only when the video playhead advances. Reading time is not inferred from a page or browser tab staying open. Daily study-time and lesson-completion history starts with migration `0017_analytics_daily_metrics`; earlier daily history is not reconstructed from current cumulative video positions. Lifetime study time is the sum of recorded verified playback intervals. Existing `QuizAttempt`, `Progress`, `VideoProgress`, `LearningDay`, and `Certificate` records remain the sources of truth; no separate analytics event stream is created.

### Doubts and discussion

Learners can open `/lms/discussions` and submit a general community question without choosing a course or lesson. Every signed-in learner can reply. Admins can answer from **Doubt discussions** in the Coding Hub admin panel, and educators can answer from that panel's educator workspace. Legacy private lesson questions remain private. Replies keep revision history, support helpful votes and can be pinned as official answers. The server enforces authenticated access and educator/admin permissions. See [the API and data notes](coding-hub-learn-doubt-discussions.md).
