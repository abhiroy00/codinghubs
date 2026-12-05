# Coding Hub Learn core LMS

## Publish an enrolled course

1. Apply the Django migrations. In Django admin, create or review the commerce course under Courses and confirm its category and checkout details.
2. Create a Learning Course, select its commerce course and enable **Requires enrollment**. The mapping uses the selected record, independent of the two URL slugs. New courses created in Django admin start inactive.
3. Add modules, chapters and lessons. Use the existing draft, review and lesson publication workflow. Store approved references and resources with the lesson. Treat external resource URLs as links that may have their own access rules.
4. In the Learning Course list, select **Publish complete courses**. This requires course change and lesson publication permissions. Each module needs at least one published lesson, and every existing lesson must have a published version. Revised drafts can retain a previously approved snapshot. **Unpublish courses** removes the course from the catalog and blocks learner access.
5. Test enrollment through verified checkout or use **Grant LMS access to selected orderless enrollments** in Django admin. A legacy orderless enrollment requires this explicit grant before access is available. The admin action records the authorizing account and writes an admin log entry. Use **Revoke LMS access for selected enrollments** to block access while preserving the enrollment and progress records.

For the paid pilot, use a new or approved unpublished course on staging. Existing active courses retain their public behavior by default. The current course-payment integration does not listen for refund events to revoke LMS access automatically. Staff must revoke LMS access or update the linked payment state through the approved business workflow when a payment is refunded.

## Student and catalog API

- `GET /api/lms/v1/my-learning/` lists the authenticated student's enrollments in pages of 25. An entry is `ready`, `materials_pending`, or `access_unavailable`. A ready entry resumes the most recent progress on a current published lesson, falling back to the first published lesson in curriculum order. Completion counts use four recorded parts and a quiz score of at least 80 percent. Archived and stale lesson versions do not count.
- `GET /api/learning/courses/?q=python&category=Engineering&level=beginner` searches active courses by title, summary or category. Filters combine with the search term. Restricted courses can advertise public catalog metadata.
- Open a ready lesson at `/learn/{learning_course_slug}/{resume_lesson_slug}/`. Restricted routes serve an uncacheable shell. The API checks access before returning curriculum, lesson content, quizzes, submissions, or progress. Staff draft preview continues to require explicit staff permissions.

In staging, publish a fully reviewed course, grant a test enrollment, open the lesson while signed in, save progress, then revoke the enrollment. Verify the API returns no lesson or progress data after revocation and that the sitemap and server-rendered HTML contain no restricted lesson content. Check an existing public course and the existing enrollment dashboard as regression cases. The dedicated LMS client follows in the student web phase.
