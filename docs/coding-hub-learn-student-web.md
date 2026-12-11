# Coding Hub Learn student web portal

Open `/lms/` to sign in, see enrolled courses, browse the catalog, open issued certificates, and update the name on the account. Existing dashboard and checkout-completion screens link to My Learning. Learners use the same account and progress as the public academy.

For a pilot, publish and map a reviewed academy course, then confirm a test enrollment. Choose **Resume lesson** from My Learning. The existing academy player presents the curriculum, resources, quiz, assignment workspace and notes while retaining the LMS route. Finish the lesson parts and pass the quiz, then return to My Learning to confirm the checkpoint. Assignment evidence and grading remain in the existing reviewed workflow.

Use a **Video** section in the learning editor for a direct HTTPS media URL, a transcript and optional HTTPS captions. The native player requests the media when used and falls back to the transcript on playback failure. Serve paid-course media from a delivery provider with appropriate URL-level access controls. If captions are hosted separately, the media and captions need compatible cross-origin headers. The portal can view certificates already issued by interview-prep. Academy certificate issuance follows the assessment and certificate phase.

The same application build serves the website and this portal. Nginx serves the SPA shell for LMS links, with noindex metadata. No separate Node service is required. Staff or production rollout still needs a reviewed pilot course, configured media sources and staging verification.

### My courses and saved activity

`GET /api/lms/v1/my-learning/` remains the source of truth for course access and progress. Its authenticated, learner-scoped records include the learning course category and effort hours when mapped, plus `last_activity_at` from that learner's current lesson progress or published-video watch reports. This is the most recent saved learning activity, not a page-view analytics record. It is `null` when no progress has been saved. The UI uses existing Coding Hubs course artwork, displays recently active courses, and keeps search, status filters and grid/list views on the same API response. Status and completion percentages are calculated from the returned lesson and video totals.

The instructor field is not currently part of the learning course model, so My Courses does not invent instructor data. No schema migration or new endpoint is needed for these fields.

### Doubts and discussion

Learners can open `/lms/discussions` or follow the lesson-scoped **Doubts & Discussion** link from an enrolled lesson. Questions are private by default, tied to the current published lesson version and can be explicitly shared with other learners who have access to that lesson. The thread supports educator replies, learner follow-ups, answer revisions, helpful votes and pinned official answers. Educators with assigned course access receive an LMS **Doubt inbox** at `/lms/educator/doubts`. The server applies the existing assignment checks to each request. See [the API and data notes](coding-hub-learn-doubt-discussions.md).
