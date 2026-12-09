# Light mobile learning workspace

## Objective and scope

On 9 December 2026, the founder requested deleting the mobile background and login theme and adapting the UI/UX of [Stenoshala](https://www.stenoshala.com/) for Coding Hubs. This supersedes the cinematic preview. Scope is the existing Expo Android/iOS client; the public website, staff app and Django APIs are unchanged.

The public reference homepage and its stylesheet were inspected. Its light canvas, white bordered cards, blue actions, search, subject groups, practice shortcuts and navigation inform the native layout. Coding Hubs retains its own brand, educational content and course-access rules. No competitor assets, testimonials, contacts, paid services or proprietary application code are imported.

## Implementation

- `mobile/src/theme.ts`, `ui.tsx`, root/student/tab layouts and `app.json`: light backgrounds, navy headings, blue buttons, yellow accents, opaque white surfaces, dark status-bar content and light keyboards. Existing screens inherit shared tokens. Inter and the existing local icon font are retained; no new dependencies or remote font requests are added.
- `LoginShell.tsx`, `DemoLogin.tsx`, `app/login.tsx`: shared responsive login layout, labeled fields, clear selected methods, readable validation and keyboard-aware scrolling. Both demo and production forms use the new design. Production login/registration/recovery and demo isolation remain unchanged.
- `auth.tsx`, `app-entry.ts`, root layout: successful login/registration opens the student app directly. Session restoration and notification routing remain protected by authentication.
- Deleted `app/intro.tsx`, `CinematicScene.tsx`, `CinematicBackdrop.tsx`, `cinematic-model.ts`, `cinematic-assets.ts` and `use-cinematic-rain.ts`. Removed the unused `expo-blur` dependency and updated the lockfile. There are no cinematic background image/video requests or intro gate in the current app.
- Home: greeting, search entry, Coding Hubs learning banner, four learning shortcuts, real learning statistics, resume enrollment, subject filters, course cards and learning tools. Catalog, enrollment and dashboard data reuse existing query keys and the shared refresh policy. Pending/error/empty states and pull-to-refresh are provided; no fabricated statistics or production courses are introduced.
- `ExploreCourseCard.tsx`, `app-header.tsx`, `drawer.tsx`, `reference-components.tsx`: white course panels with category/format/access information, course-detail navigation, notification/menu actions, account summary and selected menu state. Existing catalog search, sort and filter behavior is preserved. Native targets remain at least 48 units; layouts allow wrapping and shared screen content is capped at 760 units.
- `app.json` also requests light native appearance and a light splash background with the existing Coding Hubs logo. Standalone builds need rebuilding to pick up native configuration changes.

## Verification

- A focused theme contrast regression failed against the previous dark palette and passed with the new Coding Hubs tokens. White-on-blue actions, navy/body/muted text on light panels, and dark text on yellow meet the test's WCAG AA contrast threshold.
- `npm run typecheck`: passed.
- `npm test`: all 33 tests passed, including authentication gating, production demo exclusion, course access/navigation, course discovery, shared learning synchronization and video progress checks. Obsolete cinematic geometry/motion tests were removed with their implementation.
- `npm run bundle:android` and `npm run bundle:ios`: passed. Final command results are recorded in `/tmp/codinghubs-stenoshala-{tests,android,ios}.log`.
- `git diff --check`: passed.
- The connected vivo V2025 running Expo Go was reloaded. Native inspector verified `DemoLogin` and `LoginShell` mounted with the new light-login copy and fields; no JavaScript exceptions appeared in the observation window. Existing entered login details were preserved. Home and the remaining screens still require a visual phone walkthrough; source/bundle checks do not establish visual correctness, keyboard behavior or large-text layout on each device.
- During live editing, Metro briefly reported imports of already-deleted cinematic modules before their consumers were rewritten. The final full reload compiled successfully and mounted the new login. Expo Go also reports its existing remote-push limitations; local notification behavior is unchanged.

The previous mobile source, assets and tests are backed up in `/tmp/codinghubs-before-stenoshala-redesign.zip`. No commit, push, production deployment, account mutation or paid service is included.
