# LMS doubt and discussion workflow

The student LMS includes a general Doubts & Discussion community. Learners can post a question without choosing a course or lesson, and every signed-in learner can read and reply. Educators answer from **Doubt discussions** in the Coding Hub admin panel; educators can also access the queue from their educator workspace. Lesson-scoped private doubts from older clients remain visible only to their learner and authorized educators. The legacy lesson API keeps private as its default for older clients, including mobile.

## Web routes

- `/lms/discussions` — general community questions plus the learner's accessible legacy lesson threads, with search and status filters.
- `/admin-panel/educator/doubts` - assignment-scoped educator inbox, filters, replies and answer history.
- `/admin-panel/doubt-discussions` - staff/admin inbox for community questions, replies and answer history.
- New community questions are not tied to a lesson or course.

Educator navigation is conditional on the read-only `can_review_doubts` field from the signed-in profile. Every read and write remains permission-checked by Django; hiding a navigation link is not an authorization boundary.

## API

All routes below are under `/api/learning/` and require an active authenticated account, except where the existing view enforces additional staff/educator permissions.

| Method and path | Purpose |
| --- | --- |
| `GET, POST /discussions/?q=&status=&page=` | Read community discussions or post a general question without a course or lesson |
| `GET, POST /concepts/{slug}/doubts/` | Read or create a lesson-bound question; LMS creation sets public visibility and includes title, details and idempotency key |
| `GET /doubts/review/?q=&status=&course=&lesson=&page=` | Educator's assigned review queue or permissioned staff queue |
| `GET /doubts/{uuid}/` | Visible doubt details and immutable answer revisions |
| `GET, POST /doubts/{uuid}/messages/` | Chronological messages or authenticated community reply |
| `POST /doubts/{uuid}/` | Educator answer using compare-and-set reply version |
| `PATCH /doubt-messages/{id}/` | Revise an educator answer while appending answer history |
| `POST /doubt-messages/{id}/pin/` | Pin/unpin an official answer for its authorized thread |
| `POST, DELETE /doubt-messages/{id}/vote/` | Add or remove the current user's helpful vote |
| `GET /doubt-notifications/` | Recipient-scoped in-app doubt notifications |
| `POST /doubt-notifications/{id}/read/` | Mark a visible notification as read |

## Data and compatibility

The module extends `LessonDoubt` with a title and private/public visibility, reuses `DoubtReply` as the immutable answer revision ledger, and adds `DoubtMessage`, `DoubtMessageVote` and `LearningNotification`. Migration `0014_doubt_discussion_threads` backfills existing questions and answers into threads. Migration `0015_community_doubt_questions` allows new general community questions to omit a lesson while retaining the legacy lesson endpoint and its private default.

Helpful votes are unique per user and message. Only educator answers can receive votes or pins. Staff pins and answers require the existing explicit learning permissions; educators must be assigned to the learner's course/batch under the same time-bound checks used by the existing review queue. In-app notice records stay in the Django learning API and do not change mobile or live-class notification delivery.

## Local verification

Focused backend coverage: `python manage.py test apps.learning.test_doubts`. Migration drift: `python manage.py makemigrations --check --dry-run`. LMS TypeScript: run `npx tsc -b` from `frontend/`. Focused web UI coverage: `npm test -- --run src/learning/DoubtDiscussion.test.tsx` from `frontend/`.
