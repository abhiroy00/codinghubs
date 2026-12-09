# Direct video playback without a second login

9 December 2026. The founder requested that Watch video never ask for another username/password. Public/free course playback now has a separate read-only API so a local demo identity does not need to masquerade as an authenticated server account.

## App behavior

- A demo user selects a public course and taps Watch videos; the app loads its playlist and embedded player directly. The per-video LMS sign-in screen has been removed from this flow.
- Home prefers an actual available public LMS video course over the third-party sample. The sample remains a fallback if no video course is available.
- Public playback shows all published videos of the selected public course. It makes no progress writes, issues no certificate and labels progress as unsaved in demo mode.
- Existing authenticated users keep their original tracked playlist, saved position, sequential unlock and certificate rules. The one app session is reused; there is no second video login.
- Restricted/inactive courses and draft videos are not exposed by the public endpoint. A restricted course is shown as unavailable in demo, rather than opening a username/password form.

The previously captured live catalog contained seven public courses, with ten Python videos and one database video. These are historical observations; no new live count or phone playback result is claimed.

## API contract

`GET /api/learning/courses/{course}/public-videos/` accepts no credentials and returns the existing series shape plus `public_playback: true`. The query requires `is_active=True` and `requires_enrollment=False`, and filters to published videos ordered by position/id. Personal positions are zero, completed is false, every published public video is playable, and certificate is null. Responses use `private, no-store`, so a subsequent read reflects publication/access changes.

Restricted, inactive and unknown course slugs return 404. POST returns 405. The original tracked playlist and progress endpoints still require authentication; there is no anonymous progress/completion path. The public endpoint ignores authentication headers and does not consult learner progress.

## Concrete deployment scope

Backend runtime changes:

1. `backend/apps/learning/video_series.py`: add `PublicVideoSeriesView`.
2. `backend/apps/learning/urls.py`: register the new public playlist route.
3. `backend/apps/foundation/openapi.json`: add the route and public response schema without changing existing routes.

Verification coverage is in `backend/apps/learning/test_public_videos.py`. No migration, new dependency, paid service, database seed or enrollment grant is needed. Rollback removes/disables this endpoint; existing tracked learning remains unchanged. The mobile demo will show a retry/unavailable state if the endpoint is missing, so backend deployment must precede considering the feature live.

The current repository deployment runs through `main` → GitHub Actions → container deployment, as documented in `DEPLOY.md`. Only this reviewed backend change should be included in its deployment commit; other pending mobile/workspace changes are outside that deployment scope. No push, production release or protected data mutation was performed in this task.

## Local verification

- Mobile TypeScript and all **82 mobile tests passed**; Android and iOS Expo exports passed.
- Selected Django suite: **24 tests run, 23 passed, one PostgreSQL-only concurrency test skipped** under the isolated SQLite test settings.
- Six new server tests cover anonymous public playback, no progress/certificate side effects, restricted/inactive/unknown denial, authenticated non-bypass, no personal-state disclosure, protected write endpoints and unpublish refresh.
- Native regression checks cover anonymous GET without headers/cookies, rejected invalid slugs, public-course Home selection and restricted-course exclusion.
- Diff whitespace checks passed. Real-device/provider playback and the new live endpoint are not verified until deployment.

## Remaining approval

The user's attached implementation brief explicitly says: “Obtain separate approval before production deployment”. The local implementation is ready for review; enabling it against `https://codinghubs.in/api` requires approval for the scoped backend deployment above. Until then, the live API continues to require authentication on its existing video endpoint.

Live diagnosis follow-up: a normally validated HTTPS GET to `/api/learning/courses/python/public-videos/` returned HTTP 404 with the server's HTML Not Found page. The new route is not available on the live deployment. The mobile API previously mapped every 403/404 to an account error; public-video failures now use neutral video-unavailability copy and leave the demo session intact. TypeScript and all 83 mobile tests pass, including 401/403/404 cases. This copy fix does not make playback live: the reviewed backend deployment above remains necessary and awaits explicit approval.
