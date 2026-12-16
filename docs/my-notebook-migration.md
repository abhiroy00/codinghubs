# My Notebook migration and operations

Migration `learning.0019_unified_notebook` extends the existing private learning records. It does not create a second database or delete existing student data.

## Data behavior

- Existing `VideoNote` and `VideoBookmark` rows keep their primary keys and remain available through the existing video APIs. Their deletes now set `deleted_at`; restore is available from the unified Notebook API.
- Each non-empty `Progress.notes` value is copied to a `VideoNote` associated with the same learner, course, module, lesson and `Progress` row. The source `Progress.notes` value is retained. Lesson note edits synchronize the plain-text representation back to `Progress.notes` for compatibility with the lesson page.
- Existing `Progress.bookmark` values stay intact. Additional title, description, star, revision and trash metadata are additive.
- Notebook records remain user-owned. The new API uses the authenticated user for all reads and writes; the request body has no owner field.

## Local verification and rollout

Run `python manage.py check`, `python manage.py makemigrations learning --check --dry-run`, and the learning API tests against a disposable test database. Review the migration plan in the intended environment before applying migrations. This change has not been applied to production by this implementation task.

## Rollback

Roll back application code first. Migration reversal is deliberately guarded: it refuses to reverse while independent notes, notebook-only bookmark state, starred/revision state, or edited note state would be dropped. Export those items or migrate them to a compatible schema before reversing. The copied legacy lesson-note rows are removed only after the guard passes; the original `Progress.notes` text remains available. Never use a schema reset or production database recreation as a rollback method.

## Known scope limits

- The editor uses the browser's built-in content editing commands and the project's existing `nh3` allowlist. It supports headings, emphasis, lists, checklist text, blockquotes, code blocks, links and tables. It does not provide language-aware syntax highlighting, math rendering, image/diagram upload, or offline edit synchronization because the current project has no Notebook attachment storage or compatible structured-editor package.
- Export preserves the existing browser print / Save as PDF workflow. It includes note title and course/module/lesson/video context, but it is not a server-rendered binary PDF and does not include page numbering or embedded images.
- The data API combines the existing note and bookmark tables into one filtered, paginated response; it does not merge bookmarks into the note table.
