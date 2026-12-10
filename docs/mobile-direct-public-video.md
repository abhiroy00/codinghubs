# Direct video playback without a second login

9 December 2026. The founder requested that Watch video never ask for another username/password. Public/free course playback now has a separate read-only API so a local demo identity does not need to masquerade as an authenticated server account.

## App behavior

- A demo user selects a public course and taps Watch videos; the app loads its playlist and embedded player directly. The per-video LMS sign-in screen has been removed from this flow.
- Home prefers an actual available public LMS video course over the third-party sample. The sample remains a fallback if no video course is available.
- Public playback shows all published videos of the selected public course. It makes no progress writes, issues no certificate and labels progress as unsaved in demo mode.
- Existing authenticated users keep their original tracked playlist, saved position, sequential unlock and certificate rules. The one app session is reused; there is no second video login.
- Restricted/inactive courses and draft videos are not exposed by the public endpoint. A restricted course is shown as unavailable in demo, rather than opening a username/password form.

Live verification after deployment on 9 December 2026 found **22 published public videos**: Python 10, Web Development 11 and Database Engineering 1. All three public playlists returned HTTP 200 without credentials. Actual on-device video playback remains unverified; the Expo inspector disconnected before the final player check.

## API contract

`GET /api/learning/courses/{course}/public-videos/` accepts no credentials and returns the existing series shape plus `public_playback: true`. The query requires `is_active=True` and `requires_enrollment=False`, and filters to published videos ordered by position/id. Personal positions are zero, completed is false, every published public video is playable, and certificate is null. Responses use `private, no-store`, so a subsequent read reflects publication/access changes.

Restricted, inactive and unknown course slugs return 404. POST returns 405. The original tracked playlist and progress endpoints still require authentication; there is no anonymous progress/completion path. The public endpoint ignores authentication headers and does not consult learner progress.

## Concrete deployment scope

Backend runtime changes:

1. `backend/apps/learning/video_series.py`: add `PublicVideoSeriesView`.
2. `backend/apps/learning/urls.py`: register the new public playlist route.
3. `backend/apps/foundation/openapi.json`: add the route and public response schema without changing existing routes.

Verification coverage is in `backend/apps/learning/test_public_videos.py`. No migration, new dependency, paid service, database seed or enrollment grant is needed. Rollback removes/disables this endpoint; existing tracked learning remains unchanged. The mobile demo will show a retry/unavailable state if the endpoint is missing, so backend deployment must precede considering the feature live.

The repository deployment runs through `main` → GitHub Actions → container deployment, as documented in `DEPLOY.md`. The founder approved this deployment with “hn kr do”. Commit `4ccef2e840c2b262d2d3f404ddf1366bfcaed2bd` included only the three backend runtime files above and their new test file. No migration, seed or enrollment grant was performed. Later repository changes are preserved; the verified live release is `3b7bf58d672513c06c91315956f8803c5ac55eea`, which contains the public-video deployment commit.

## Local verification

- Mobile TypeScript and all **83 mobile tests passed**, including neutral public-video error handling; Android and iOS Expo exports passed before the final error-copy adjustment. The deployment's mobile CI build also passed.
- Selected Django suite: **24 tests run, 23 passed, one PostgreSQL-only concurrency test skipped** under the isolated SQLite test settings.
- Six new server tests cover anonymous public playback, no progress/certificate side effects, restricted/inactive/unknown denial, authenticated non-bypass, no personal-state disclosure, protected write endpoints and unpublish refresh.
- Native regression checks cover anonymous GET without headers/cookies, rejected invalid slugs, public-course Home selection and restricted-course exclusion.
- Diff whitespace checks passed. Actual device/provider playback is still pending; live endpoint verification is recorded below.

## Deployment and live verification

The approved deployment completed successfully in [GitHub Actions run 48279904107](https://github.com/abhiroy00/codinghubs/actions/runs/48279904107). Frontend, admin, mobile, backend tests and deployment jobs all passed. The backend CI suite ran 688 tests with eight skips and no failures; its separate admin-reset suite passed seven tests.

Normally validated HTTPS requests without cookies or authorization headers verified:

- Python, Web Development and Database Engineering public playlists return 200 with 22 videos in total, valid video IDs, `public_playback: true`, unlocked videos, zero personal positions and no certificate.
- The original tracked playlist, My Learning and personal certificates still return 401 anonymously. An unknown public course returns 404.
- Release readiness returns 200 with `catalog_ready: true`.

The earlier missing-route 404 is resolved. Public request failures use neutral video-unavailability copy and preserve the demo session rather than showing an account-access error. The connected vivo V2025 app was observed on Home with the real 10/11/1 video counts and Watch controls, but disconnected before playlist/player interaction could be verified. No actual playback success is claimed.

Local evidence is in `artifacts/mobile-platform/verification/public-video-deployment.json` and `public-video-live-result.json`. These are ignored verification artifacts, not production configuration.
