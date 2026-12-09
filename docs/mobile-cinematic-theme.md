# Full-app cinematic mobile theme

> Historical design record. Superseded on 9 December 2026 by the [light mobile workspace](mobile-stenoshala-redesign.md). The cinematic background and intro have been deleted.

## Requested outcome

On 8 December 2026 the founder requested the login screen's image/video theme throughout the mobile app as a preview. This supersedes the earlier blue-palette preference for this native UI. The public website, LMS web client, backend, real course content, enrollment rules and demo authentication behavior are unchanged.

The student shell now shares the login's supplied rainy skyline, transparent city/foreground layers, dark violet background, white text, Inter typography and pale-pink actions. Home, Explore, My Learning, Profile, My progress, course details, the lesson workspace, playlists, career editing, classes/notices, certificates and payments inherit dark translucent cards, borders and inputs. Native headers, status bar, tabs and the drawer follow the same palette. The compact layout, 48-point controls, text scaling and all existing navigation/actions remain.

Home's former spaceship artwork and floating badges are removed from `LearningHero`; educational copy, skill tags, its action and the two navigation cards remain. No additional lower Home sections or duplicate Explore rows were introduced.

## Implementation

- `mobile/src/theme.ts`: shared colors and native Inter aliases. The historical `brand`/`blue` property names remain compatible with existing components, representing headings/actions in the current palette. `onPrimary` explicitly provides dark text for pink selected controls.
- `mobile/src/CinematicBackdrop.tsx` and `mobile/app/(student)/_layout.tsx`: a single moving scene outside the nested navigator, plus a shade for legibility. Transparent stack/tab/screen backgrounds expose it. `CinematicScene.tsx` accepts a motion switch and prefetches only the three scene images outside the intro.
- `mobile/src/cinematic-model.ts`: route policy pauses rain/parallax in `/lesson/...`, `/series/...` and while the drawer is open. App backgrounding and Reduced Motion retain their existing pause/static behavior. The introductory door/tilt sequence still runs only after sign-in.
- `mobile/src/drawer.tsx`: the drawer uses the same three image layers without creating more video players, and tells the shell to pause its motion while the full-screen menu is visible.
- `mobile/src/ui.tsx`, `reference-components.tsx`, `ExploreControls.tsx`, `LessonPartContent.tsx` and `LearningHero.tsx`: shared glass styling, readable selected states and pink actions. Existing compact screen/card overrides inherit the palette.
- Root and tab layouts provide a dark navigation theme with transparent content. Native app configuration requests dark appearance and a matching splash background. Native splash/appearance configuration requires rebuilding a standalone app; Expo Go previews the JavaScript UI.
- Shared fields, demo inputs and Explore search request a dark iOS keyboard. Existing system font scaling remains enabled for educational content.

The scene continues to use the exact remote image/video URLs supplied with the login prompt. There are no new dependencies, paid services, permissions or server changes. Actual lesson/course videos continue using their existing authorized player. Background video is paused in those workspaces; it is not layered into the learning video itself.

## Verification and limits

`mobile/tests/theme.test.mjs` checks text/action contrast against dark surfaces, including alpha compositing glass over both black and bright white media; all tested combinations meet normal-text WCAG AA (4.5:1). It also checks motion is available on discovery/profile screens and paused in reading, video and drawer contexts. Existing authentication/content/player tests remain intact.

Fresh verification on 8 December 2026: all 36 tests passed, `npm run typecheck` passed, `npm run bundle:android` and `npm run bundle:ios` passed, and `git diff --check` passed. The running Metro server returned an Android development bundle containing the shared backdrop, glass palette and route motion policy. Logs are `/tmp/codinghubs-full-theme-{tests,typecheck,android,ios}.log`.

These checks validate logic, types and bundling; physical-device image framing, glass contrast over actual moving frames, scrolling, foreground/resume and visual smoothness still require checking in Expo Go. The native inspector reported no phone connected during verification of this theme change. Metro remains running at port 8081 for the preview.

The pre-change mobile source and tests are backed up in `/tmp/codinghubs-before-full-cinematic-theme.zip` so this preview can be reversed without relying on the broader uncommitted working tree. Do not restore the entire working tree or unrelated LMS work to change the theme. No commit, push or production deployment is included.
