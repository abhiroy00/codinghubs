# LMS doubt and discussion workflow

The student LMS includes a Doubts & Discussion workspace and a lesson-scoped link. Questions default to private and can be made public explicitly. Private threads are visible to their learner and authorized educators; public threads are visible only to learners who can access that published lesson. Educator inbox scope follows the existing course and batch assignment rules.

## Web routes

- `/lms/discussions` — learner's private threads and accessible public discussions, with search, status, course and lesson filters.
- `/lms/educator/doubts` — assignment-scoped educator inbox, filters and reply/edit controls.
- Lesson pages inside `/lms/learn/` link to the discussion workspace with the course and lesson preselected.

Educator navigation is conditional on the read-only `can_review_doubts` field from the signed-in profile. Every read and write remains permission-checked by Django; hiding a navigation link is not an authorization boundary.

## API

All routes below are under `/api/learning/` and require an active authenticated account, except where the existing view enforces additional staff/educator permissions.

| Method and path | Purpose |
| --- | --- |
| `GET /discussions/?q=&status=&course=&lesson=&page=` | Learner's own questions plus accessible public threads |
| `GET, POST /concepts/{slug}/doubts/` | Read or create a lesson-bound question; creation includes title, details, visibility and idempotency key |
| `GET /doubts/review/?q=&status=&course=&lesson=&page=` | Educator's assigned review queue or permissioned staff queue |
| `GET /doubts/{uuid}/` | Visible doubt details and immutable answer revisions |
| `GET, POST /doubts/{uuid}/messages/` | Chronological messages or learner follow-up |
| `POST /doubts/{uuid}/` | Educator answer using compare-and-set reply version |
| `PATCH /doubt-messages/{id}/` | Revise an educator answer while appending answer history |
| `POST /doubt-messages/{id}/pin/` | Pin/unpin an official answer for its authorized thread |
| `POST, DELETE /doubt-messages/{id}/vote/` | Add or remove the current user's helpful vote |
| `GET /doubt-notifications/` | Recipient-scoped in-app doubt notifications |
| `POST /doubt-notifications/{id}/read/` | Mark a visible notification as read |

## Data and compatibility

The module extends `LessonDoubt` with a title and private/public visibility, reuses `DoubtReply` as the immutable answer revision ledger, and adds `DoubtMessage`, `DoubtMessageVote` and `LearningNotification`. Migration `0014_doubt_discussion_threads` backfills existing questions and answers into threads and links existing revisions without removing the original fields or records. Existing endpoints remain available for the current lesson client.

Helpful votes are unique per user and message. Only educator answers can receive votes or pins. Staff pins and answers require the existing explicit learning permissions; educators must be assigned to the learner's course/batch under the same time-bound checks used by the existing review queue. In-app notice records stay in the Django learning API and do not change mobile or live-class notification delivery.

## Local verification

Focused backend coverage: `python manage.py test apps.learning.test_doubts`. Migration drift: `python manage.py makemigrations --check --dry-run`. LMS TypeScript: run `npx tsc -b` from `frontend/`. Focused web UI coverage: `npm test -- --run src/learning/DoubtDiscussion.test.tsx` from `frontend/`.
