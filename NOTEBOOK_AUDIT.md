# My Notebook Audit

Audit date: 2026-12-16. This report describes the checked-in implementation before the unified notebook changes in this worktree. Findings below are verified from source; proposed fixes are recommendations until implemented and tested.

## Current architecture

- Student web: React 19, TypeScript, Vite, React Router 7. `/lms/` is served by the existing `frontend/` Vite build; the student portal source is in `lms/src/`. There is no separate `lms/package.json` or LMS service.
- API: one Django 6.1 / Django REST Framework backend. `backend/apps/learning/` owns academy courses, curriculum, progress and video-series workspace APIs. Student-facing API responses use `PrivateLearningView`, which sets `Cache-Control: private, no-store` (`backend/apps/learning/views.py:34-37`).
- Authentication: the LMS portal uses the shared auth context and Axios client (`lms/src/StudentPortal.tsx`, `frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`). Notebook requests use this authenticated API client; server views require `IsAuthenticated`.
- Navigation and routes: the same student shell defines sidebar entries and nested paths (`lms/src/StudentPortal.tsx:348-354, 459-475`). `/lms/notebook` and `/lms/bookmarks` currently render separate components; the bookmarks route is not a redirect or tab alias.
- Global design: the shared portal shell and tokens are in `lms/src/portal.css` and `lms/design/tokens.css`. Notebook-specific styles currently live in `lms/src/video-workspace.css`.
- Existing video player: `lms/src/VideoSeries.tsx` hosts the YouTube player and passes current time and seek callbacks to `lms/src/VideoWorkspace.tsx`. The player is reusable and already opens selected episodes and timestamps from `/lms/videos/:course?episode=…&t=…`.

## Existing storage and relationships

| Record | Current storage | Verified behavior |
| --- | --- | --- |
| Written lesson notes | `learning.Progress.notes` (`backend/apps/learning/models.py:218-233`) | One plain-text note field per user and `Concept`; linked by the existing unique `(user, concept)` constraint. The lesson workspace edits it through `PATCH /api/learning/concepts/{slug}/progress/` (`backend/apps/learning/views.py:169-229`). |
| Written lesson bookmarks | `learning.Progress.bookmark` (same model) | Boolean per user and `Concept`; the lesson workspace toggles it with the same progress endpoint. |
| Video notes | `learning.VideoNote` (`backend/apps/learning/models.py:417-432`) | Plain text, timestamp and required `VideoLesson`; learner-owned, with user/time and user/video indexes. No title, star, revision status, soft-delete or version field. |
| Video bookmarks | `learning.VideoBookmark` (`backend/apps/learning/models.py:434-450`) | Video timestamp, title and description; unique per user/video/timestamp. No star or soft-delete field. |
| Video metadata | `VideoLesson.module` (`backend/apps/learning/models.py`) | Optional module relationship for playlist grouping. Published videos belong to `LearningCourse`; access and unlock state are evaluated server-side. |

No standalone lesson-note or attachment model was found. Existing schema migrations for video notes/bookmarks are in `backend/apps/learning/migrations/0012_videolesson_module_videobookmark_videonote.py`; discussion migration is `0018_discussions_announcements.py`.

## Existing API and UI implementation

- Video player note CRUD: `GET/POST /api/learning/videos/{video_id}/notes/`; update/delete `PATCH/DELETE /api/learning/video-notes/{id}/` (`backend/apps/learning/urls.py:59-65`, `backend/apps/learning/video_workspace.py:111-164`).
- Video bookmark CRUD: `GET/POST /api/learning/videos/{video_id}/bookmarks/`; update/delete `PATCH/DELETE /api/learning/video-bookmarks/{id}/` (`backend/apps/learning/video_workspace.py:167-230`).
- Notebook collections: `GET /api/learning/video-notes/` and `GET /api/learning/video-bookmarks/` return learner-scoped, paginated rows. Filters support course, video module, video lesson, text and latest/oldest ordering (`backend/apps/learning/video_workspace.py:77-109, 129-139, 192-201`).
- Written progress: `GET /api/learning/progress/` exposes the current user's accessible published lesson progress; this is the existing source used by `SavedLessonBookmarks` (`lms/src/Notebook.tsx:171-195`). `GET /api/learning/curriculum/` supplies live curriculum; no static module list is needed.
- Course/lesson access: `accessible_courses`, `accessible_concepts`, `accessible_lesson`, `video_for_user` and `unlocked_video_ids` enforce course entitlement and sequential video access (`backend/apps/learning/access.py`, `backend/apps/learning/video_workspace.py:12-41`). The latter deliberately hides later locked videos and their IDs.
- UI: `MyLearningNotebook` currently lists, searches and filters video notes, edits note text, deletes notes, and has three separate browser print/save-as-PDF actions (`lms/src/Notebook.tsx:35-115`). `SavedVideoBookmarks` lists video bookmarks plus a separate written-lesson bookmark section (`lms/src/Notebook.tsx:117-195`). `VideoWorkspacePanel` provides the existing timestamped player note/bookmark CRUD, autosave, saved-time seek and Resources tab (`lms/src/VideoWorkspace.tsx`).
- Export: `printNotesPdf` opens an HTML print page and escapes all note fields (`lms/src/video-learning.ts:59-68`). This is browser print/save-as-PDF, not a server-generated PDF. The existing three controls export video notes only; they do not include legacy `Progress.notes`.
- Editor dependencies: `frontend/package.json` has no TipTap, Lexical or Quill dependency. Existing saved note content is plain text; React renders it as text, so it is escaped by default. `backend/apps/content/sanitize.py` contains an allowlist HTML sanitizer used by the content editor; it is reusable only after confirming its policy and exposing it through a learner-note-specific validation path.
- Tests: backend coverage is in `backend/apps/learning/test_video_workspace.py`, `test_notes_sync.py`, `test_lms.py`, and `test_video_resume.py`. Frontend coverage exists for video series but there is no dedicated `Notebook.test.tsx` or `VideoWorkspace.test.tsx` in the checked-in test suite.

## Verified bugs and gaps

1. **Two separate destinations and duplicated navigation — verified.** The shell shows “My Learning Notebook” and “Saved bookmarks” as separate sidebar rows. The notebook header links out to bookmarks instead of keeping the student in one workspace.
2. **Notes cannot be created independently — verified.** `VideoNote.video` is required, and creation only exists under a video route. A personal, course, module or written-lesson note cannot be created from the notebook.
3. **Written lesson notes are omitted — verified.** `Progress.notes` is not read in `MyLearningNotebook` and is not included in `printNotesPdf`.
4. **Notebook editing is plain-text only — verified.** The notebook edit form is a textarea and player autosave sends plain content. There is no structured editor document or content-format field.
5. **No note title, star or revision workflow — verified.** `VideoNote` has no such fields; the UI/API has no starred or revision filters. Written lesson bookmark is only a boolean.
6. **Deletion is permanent — verified.** Video note and bookmark detail `DELETE` call `.delete()`; no trash, restore or soft-delete state exists.
7. **No unified search/results API — verified.** Notes and bookmarks are fetched independently (`fetchAllVideoNotes`, `fetchAllVideoBookmarks`) and combined only as separate screens. Lesson bookmarks are fetched as a full progress list and filtered client-side.
8. **Video note autosave can lose an edit made during an active request — verified from control flow.** `VideoWorkspacePanel.persistDraft` returns when `saving.current` is true, while the timer for the newer draft is cleared/restarted; the `finally` block does not replay the latest draft. Video note PATCH also has no expected-version comparison, unlike the existing written lesson progress notes endpoint.
9. **No notebook list/editor tests — verified.** Existing backend API tests cover video note/bookmark CRUD, access, timestamp validation and collection filters. There are no frontend notebook workflow tests for CRUD, unified filtering, trash, export, restore, or autosave ordering.

## Security findings

| Severity | Finding | Evidence and recommendation |
| --- | --- | --- |
| High (design constraint for new HTML support) | Storing rich text without a server allowlist would create stored XSS. Current plain-text video notes are safely rendered as React text and current PDF export HTML-escapes values. | Preserve that behavior for legacy plain text. Sanitize all rich-text saves server-side with a strict tag/attribute/URL allowlist, and sanitize again at render/export boundaries. Never render note HTML unsanitized. |
| Medium | Video note/bookmark APIs currently scope rows by `request.user` and video access/unlock. General-purpose notebook create/update/export must preserve those checks for every linked course, module, lesson and video. | Reuse `accessible_courses`, `accessible_lesson`, `video_for_user` and `unlocked_video_ids`; never accept user ownership from request data. Add cross-student tests. |
| Medium | Existing video note deletion is hard-delete, so recovery and audit of accidental deletion are impossible. | Use an additive soft-delete field and restore operation. Keep the current per-video deletion contract compatible by making it move an item to trash. |
| Low | The note export uses a browser print window rather than an isolated server-generated PDF. It escapes inserted text, but adding rich content needs an HTML sanitizer before composing the print page. | Reuse the existing browser print flow and render only sanitized note HTML. Keep export querysets user-owned and access-filtered. |

No verified cross-user IDOR was found in the current video workspace queries: collection queries filter by the authenticated user, and detail lookups include both owner and an accessible/unlocked video. This finding is limited to the inspected routes; new unified endpoints need equivalent tests.

## Reusable pieces

- Existing global shell, navigation and tokens: `lms/src/StudentPortal.tsx`, `lms/src/portal.css`, `lms/design/tokens.css`.
- Existing authenticated API: `frontend/src/lib/api.ts`.
- Existing course access, curriculum, progress, video and timestamp seek: `backend/apps/learning/access.py`, `backend/apps/learning/video_workspace.py`, `lms/src/VideoSeries.tsx`, `lms/src/VideoWorkspace.tsx`, `lms/src/video-learning.ts`.
- Existing written lesson bookmarks/notes: `Progress.bookmark`, `Progress.notes`, `GET /api/learning/progress/`, `PATCH /api/learning/concepts/{slug}/progress/`, `Learning.tsx`.
- Existing HTML allowlist sanitizer: `backend/apps/content/sanitize.py`.
- Existing PDF print page: `printNotesPdf` in `lms/src/video-learning.ts`.

## Proposed implementation plan

1. Extend `VideoNote` additively to represent personal/course/module/lesson/video notes while retaining its existing rows and per-video URLs. Migrate legacy written `Progress.notes` into linked notebook rows without discarding the source text; synchronize edits back to the existing lesson editor.
2. Add note title, format, star, revision, soft-delete, client idempotency key and edit version; add corresponding star/soft-delete metadata for video and written bookmarks. Add a private, learner-owned unified list/create API with access-checked course/module/lesson/video options and bounded server-side search/filter/sort/pagination.
3. Keep existing per-video endpoints and seek integration, extend payloads for title/format/version/status, and make autosave version-aware without dropping newer local edits.
4. Replace the two LMS sidebar rows and list screens with one two-panel `/lms/notebook` workspace. Use tabs for All, My Notes, Bookmarks, Starred and Revision, with Trash in a secondary menu. Add independent note creation, compact rich-text toolbar, filters, status/error/empty/loading states and a single export menu.
5. Keep `/lms/bookmarks` as a compatible route alias that opens the unified Bookmarks tab. Keep the global portal shell unchanged. Link timestamp items back to the existing video route with `episode` and `t` query parameters; link written items using stable lesson slugs.
6. Add backend data/API tests for migration preservation, two-user isolation, access validation, XSS sanitization, idempotent create, version conflict, soft-delete/restore, search/filter/export and course context. Add frontend tests for tabs, editor autosave/conflict, filtering, bookmarks and alias routing.

## Migration and rollback strategy

- Add one additive learning migration after `0018_discussions_announcements.py`. Alter the existing video-note table rather than replacing legacy notes/bookmarks. Add nullable context fields and status fields, using safe defaults for existing rows. Backfill each non-empty `Progress.notes` into a linked `VideoNote` and retain the original `Progress.notes` value for compatibility and rollback.
- Keep video timestamp bookmarks and written lesson bookmarks in their existing records; add metadata columns rather than converting or deleting them.
- Run migration tests on a disposable/sanitized test database, assert legacy rows and text are unchanged, and test forward and reverse migration behavior. Do not run migrations on production or touch production student records in this task.
- Roll back application code first. Reverse the additive migration only after confirming the database has no new note types/status data that would be lost. Since rollback may remove workspace-only fields or content, keep a database backup in any staging/production rollout and document that deployed user-authored notes must be exported or retained before reversing schema.

## Scope limits identified for implementation

- The repository has no editor package; implementing a self-contained accessible toolbar over a contenteditable surface avoids a new dependency but cannot promise language-specific syntax coloring, equation rendering, or diagram upload without further dependencies/storage contracts. Those capabilities must be reported as limitations unless a compatible current dependency is found.
- Existing “PDF” export invokes the browser print dialog. Preserving this behavior avoids new paid services or libraries; actual binary PDF rendering and image attachments are not present in the current architecture.
- Cross-device persistence uses the existing shared Django API. True offline editing would require an explicit local conflict/storage policy and is outside the existing client contract.
