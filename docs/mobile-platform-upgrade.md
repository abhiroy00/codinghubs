# Coding Hub mobile learning upgrade

Implementation and verification record: 9 December 2026.

**Later Home update:** The founder subsequently requested a compact clickable class banner and less content. Home now shows one class card, a compact resume row, three shortcuts and up to three course rows. Weekly stats, category chips and duplicate footer links were removed. Real accounts open an accessible LMS video series, preferring an enrolled course; the development demo opens an attributed freeCodeCamp sample. The earlier no-banner notes below describe the previous review, not the current Home. See [class Home update](mobile-class-home.md). Changes are local; no production deployment, production schema migration, store submission or paid service was performed.

## Scope and current design

The existing Expo/React Native app and shared Django API remain authoritative. Five tabs provide Home, Courses, My Learning, Practice and Profile. The light interface uses Coding Hub blue/yellow, bundled Inter, concise labels and original course artwork. Home prioritizes the existing enrollment resume action and learning shortcuts.

**Home has no banner.** This is the founder's latest explicit decision and supersedes the attached brief's banner requirement. Neither the generated illustration nor Coding Hubs classroom photos appear there. The banner component, licensed stock candidates and staff configuration are retained for a future explicit decision; publishing a banner does not currently make Home display it.

Course paths, written lessons, native assessments, resources and video series use existing published LMS content. My Learning initially shows enrollments, with All content available separately. Practice surfaces published exercises/quizzes and attempt history; Projects uses lesson assignment submissions and staff feedback. Lesson tabs provide learning, personal notes, resources and questions. Certificates use the existing application/review/issuance workflow; a submitted application is not an issued certificate. Profile includes help and privacy links.

Offline functionality covers personal notes and permitted public unsigned HTTPS PDFs, with a 20 MB limit and PDF signature validation. Notes are scoped to account and lesson version. Explicit synchronization compares the exact previous server text under a database lock; conflicts retain the local draft. Capability detection prevents an old backend silently accepting an unsafe sync. Explicit sign-out removes that account's local copies; session expiry suspends writes while retaining drafts. Cold-start access still requires successful session restoration. YouTube video downloads and offline video progress queues are not provided.

Video resume uses a separate last playhead position while furthest watched progress and completion stay monotonic. Native background/blur and iframe visibility handlers pause and attempt a checkpoint. Abrupt process termination can still lose unsent progress; cross-device ordering uses accepted server arrival order.

## Changed areas

| Area | Implementation |
| --- | --- |
| Native screens | `mobile/app/(student)/`, shared components and pure models in `mobile/src/` |
| Notes/PDF storage | `offline-model.ts`, `offline-store.ts`, `offline-sync.ts`, `offline-note-editor.tsx`, Downloads |
| Demo adapter | `demo-content.ts`, `demo-session.ts`, `demo-work.ts`; isolated samples and pending submissions |
| Shared backend | `backend/apps/learning/` doubts, banner configuration, note conflict handling and video resume |
| Contract | `backend/apps/foundation/openapi.json` and route coverage |
| Staff navigation | `admin-panel/src/learning/MobileWorkspace.tsx` and `AdminApp.tsx` |
| Evidence | `mobile/tests/`, learning backend tests, the design/font documents linked below |

## API and migration mapping

Paths below are relative to `/api/`. Existing account/session APIs are reused; no alternate production identity system was added.

| Workflow | API/model |
| --- | --- |
| Published courses and lessons | `learning/courses/`, `learning/curriculum/`, `learning/concepts/{slug}/` |
| Ordered videos and resume | `learning/courses/{course}/videos/`, `learning/videos/{id}/progress/`; `VideoProgress.last_position` separate from `watched_seconds` |
| Notes | `learning/concepts/{slug}/progress/`; optional `expected_notes` exact comparison; capability `learning/release/` → `notes_compare_and_set` |
| Practice and projects | Existing concept `quiz/`, `quiz-attempts/`, `submissions/` |
| Learner questions | `learning/concepts/{slug}/doubts/`; UUID request key, lesson version and question |
| Scoped staff answers | `learning/doubts/review/`, `learning/doubts/{uuid}/`; reply version conflict handling and audit records |
| Future banner configuration | `learning/banners/`; published ordered records and approved destination enum |
| Institute credentials | Existing `certificates/applications/`, `certificates/mine/`, authorized issued PDF and verification flow |

Additive learning migrations are `0008_lesson_doubts`, `0009_learning_banner` and `0010_video_last_position`. The last migration backfills the playhead from existing furthest watched values. Apply them to an authorized local/staging database before testing the new server features:

```sh
backend/.venv/bin/python backend/manage.py migrate
```

Use the environment's existing database settings. This command has not been run against production. Existing clients may omit the new optional note comparison field, and existing progress/completion fields remain supported.

## Staff workflow

1. Sign into the existing staff app and open **Learning platform → Mobile workspace**. Existing staff authorization remains required.
2. Open **Video series**, select the course and use the existing editor to configure the supported video source, order and publication state. Use existing curriculum tools for written lessons/resources; mobile does not maintain a duplicate content database.
3. Publish and reopen/pull-refresh the mobile course. Catalog/curriculum/enrollments refresh on focus/mount and every minute while observed in the foreground; error polling backs off to five minutes. A playlist refetches when reopened, rather than changing under active playback.
4. Use the questions inbox for learner doubts and the existing assessment review for assignments. Django staff pages require their existing staff session and model permissions; the bridge does not grant permissions.
5. If preparing future banners, open `/admin/learning/learningbanner/`, set licensed HTTPS photo URL, alternative text, short headline, approved destination, optional course, order and published state. Changes appear in the banner API; **Home rendering remains disabled**.
6. Review certificate applications through the existing certificate staff workflow. Issue only after that workflow's checks; the app displays pending/revoked/replaced status and authorized issued documents.

## Reproducible local preview and checks

Use the committed lockfile and the repository's supported Node version:

```sh
cd mobile
npm ci
# Copy .env.example to ignored .env.local and configure a reachable API base.
npm start
npm run typecheck
npm test
npm run bundle:android
npm run bundle:ios
```

The requested development preview sets `EXPO_PUBLIC_DEMO_LOGIN=1`. Demo email is `demo@codinghubs.in`, mobile is `9876543210`, password is `demo1234`, and local OTP is `123456`. Demo data is synthetic and isolated; drafts/questions/applications are not sent to production. Production exports disable demo authentication even when that flag is present. Set the flag to `0` and restart Metro for existing real LMS account sign-in. Real email/mobile OTP authentication was not added to the backend; the existing production login/recovery flow remains in use.

Android/iOS exports are Hermes JavaScript/assets under `mobile/dist/android` and `mobile/dist/ios`; they are **not signed APK/AAB/IPA packages**. Native archives require the platform toolchains/signing setup. New file-system/sharing dependencies require rebuilding a custom development/store client.

## Verification and limits

- Mobile TypeScript: passed. All **60 mobile tests passed**, including nine player VM cases, note conflict/account isolation, demo submissions, certificate validation, banner destinations and refresh behavior.
- Android and iOS Expo exports: passed on final integrated source. These verify bundling, not iOS runtime behavior.
- Admin production build: passed; existing large-chunk warning remains.
- Selected Django learning/foundation/certificate suite: **69 tests run, 68 passed, one PostgreSQL-only concurrency case skipped** under SQLite. Tests include access scoping, replay/version conflicts, note synchronization and video migration/backfill.
- `makemigrations --check --dry-run`: no changes detected. `git diff --check`: passed.
- Connected physical Android: vivo V2025, Android 13, Expo Go. Inspected the actual banner-free Home screenshot and native controls. This does not establish all screen reader, large-text, Hindi fallback or landscape behavior.
- Invoked the local demo PDF save through the mounted Downloads control, but did not complete a stable readback/open-in-viewer check on the phone. Treat native PDF viewing as pending, rather than inferring success from the callback.
- Local Django tests use an isolated SQLite database and a temporary settings module replacing manifest static storage because collected static files are absent in this checkout. Production settings were not weakened. Full PostgreSQL concurrency verification remains pending.
- Public read-only content audit found seven active learning courses and eleven published course videos, with no published written lessons at that time. The separate marketing course catalog is not the LMS publication source. Demo has a synthetic Python lesson/assignment; it is not proof of real-account content publication.
- No authenticated staging account/provider source was supplied. Real account video playback, background/foreground recovery, cross-device resume, staff publish/edit/unpublish through the deployed UI, certificate issuance/PDF authorization and notification delivery still need a staging pass after migrations/deployment.
- No iOS device/simulator, Xcode or Android SDK was available for native archives. Expo Go remote push support is limited; use a development build for push verification.

This upgrade supplies runnable source and local checks. It is not a production release approval or a claim that the outstanding staging/device cases passed.

Local evidence is retained in ignored `artifacts/mobile-platform/verification/` and `artifacts/mobile-platform/screenshots/home-no-banner.png`. The running LAN preview at verification time was `exp://192.168.1.4:8081`; Metro must remain running and the phone must be able to reach that address.

To reproduce the selected backend suite without collected static files, create a temporary settings file outside the repository with `from config.settings import *` and override only `STORAGES['staticfiles']` to `django.contrib.staticfiles.storage.StaticFilesStorage`. With that module named `codinghubs_backend_test_settings` on `/tmp`:

```sh
PYTHONPATH=/tmp:backend DATABASE_URL=sqlite:///:memory: DEBUG=True \
  backend/.venv/bin/python backend/manage.py test \
  apps.learning.test_banners apps.learning.test_video_resume \
  apps.learning.test_video_resume_migration apps.learning.test_video_series \
  apps.learning.test_doubts apps.learning.test_notes_sync \
  apps.learning.test_assessments apps.foundation.tests apps.certificates \
  --settings=codinghubs_backend_test_settings --noinput
```

## Design evidence

- [Product reference research](design/mobile-product-references.md): official Coursera, Udemy and Mimo patterns, adapted into original Coding Hub layouts.
- [Photo provenance manifest](design/mobile-photo-assets.json): source/author/license/date/hash/crop/alt/release observations for retained stock candidates, explicitly inactive on Home.
- [Font and player review](mobile-font-review.md): Inter choice, bundled notices, Hindi fallback and outstanding device checks.
- [Earlier content parity audit](mobile-lms-content-parity.md): supported content formats and native/shared renderer boundary.

The earlier generated banner has been archived locally and is superseded by the no-banner decision.
