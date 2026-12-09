# Mobile educational reference theme

> Historical design record. Superseded on 9 December 2026 by the [light mobile workspace](mobile-stenoshala-redesign.md). The cinematic background and intro have been deleted.

The following records the earlier blue/DM Sans implementation. The founder subsequently requested the login's image/video theme throughout the app; [full-app cinematic theme](mobile-cinematic-theme.md) describes the current dark glass/Inter preview. Compact sizing and educational navigation from this work are retained, while the spaceship hero has been removed from the rendered interface.

## Objective and scope

Adapt the supplied DM Sans and rounded 404-page layout to the existing educational Expo app, using Coding Hub's blue branding as requested in the follow-up. Home, login, course discovery, My Learning, profile, navigation and shared lesson UI use the new theme. Educational copy, Coding Hub identity, real course data, enrollment checks, authenticated APIs and video playback stay in the native app. Lessons and menus remain scrollable so educational content is accessible on small screens and with larger text.

The current palette follows `AGENTS.md`: primary navy `#153B73`, secondary blue `#2563EB`, yellow `#F4C542`, background `#F7F9FC` and text `#172033`. Primary buttons, selected tabs, progress bars, links and navigation icons use blue/navy; yellow is reserved for small accents. Course badges and profile decoration use light blue surfaces. The reference's layout, typography and educational artwork remain in place.

Home ends after the My classroom and Explore courses navigation cards. The previous lower sections (statistics, weekly goal, library, records, lesson resume, assignments, upcoming classes and activity) are preserved in the authenticated `mobile/app/(student)/progress.tsx` screen, reached through **My progress** in the menu. Existing course, class, certificate and profile pages remain available through their usual navigation.

The Home simplification passed TypeScript and a fresh Android export. Comparing against the previous Home source confirms all moved lower sections and weekly-goal handlers are retained on My progress. Expo Go was sent a reload; navigation on a physical device still needs manual verification.

## Explore discovery

The Explore tab uses `explore-model.ts`, `ExploreCourseCard.tsx` and `ExploreControls.tsx`, with the existing blue palette and shared catalog API. Following the supplied phone screenshot, the oversized spotlight carousel and repeated course cards were replaced with one compact course list. The unused `ExploreFeatured.tsx` component was removed.

- A 22px heading, 14px course titles, 12px metadata, 48px artwork, 12px card padding and 8px section gaps reduce the screen's visual size. `Screen compact` and `AppHeader compact` apply only to Explore. Other screens retain their existing spacing.
- There is one category strip and one result count. Format, level and sort controls appear inside the filter disclosure. Chips have 32px visual pills inside 48px touch targets; text continues to respect device font scaling.
- Search matches every entered word across title, summary, category, level and skills. Video, written and Ready to learn filters combine with category/level filters. Ready to learn requires published content and the existing server-provided access decision. Suggested, Most lessons and A–Z sorting, clearing filters, empty states and retry remain available.
- Each course is rendered once. Tapping its compact row opens course details, where the complete summary, skills, outcomes, enrollment options and existing authorized video/lesson actions remain available. Repeated summaries, skill chips, Read more, study and details buttons were removed from the Explore list.
- Pull-to-refresh, the refresh button and a small Programs & pricing link remain. There are no new dependencies or backend changes.

Six discovery tests cover composed search/filters, access checks, real-count sorting, source-array preservation, refreshed categories and empty/reset states. Manual device checks should cover compact sizing at default and large text, category scrolling, search, filter reset, pull-to-refresh, failed requests and opening course details/video playback. Builds and model tests do not establish physical-device visual verification.

Compact-layout verification on 8 December 2026: TypeScript and all 24 mobile tests passed; fresh Android (1,332 modules) and iOS (1,337 modules) exports passed. The local Android bundle returned HTTP 200 with the compact search and preserved enrollment details, and without the removed spotlight/intro copy. Expo Go was reloaded. Logs: `/tmp/codinghubs-explore-compact-{tests,android,ios}.log`. The previous Explore source is backed up at `/tmp/codinghubs-explore-before-compact.zip`; the updated layout has not been visually verified on a physical device.

## Implementation

Home and My Learning now use the same compact 16px gutters/8px gaps and header spacing as Explore/Profile. Home keeps its existing hero and two navigation cards, with a 96px artwork scene, 24px heading, 11–12px supporting text, 36px navigation icons and 12px card padding. My Learning uses a 22px heading, compact enrollment cards (14px titles/12px metadata), smaller action labels and a refresh icon/pull-to-refresh instead of the extra full-width refresh button. `LearningHero.dense`, `NavigationCard.compact`, `EnrollmentCard.compact` and `Button.compact` are opt-in; login, My progress and other existing consumers keep their previous sizing. Enrollment checks, all video/lesson/detail actions and automatic synchronization are preserved. Text continues to scale with device settings, and buttons retain at least 48px touch height.

Home/My Learning verification: TypeScript and all 28 tests passed, including artwork focal-point checks for the new dense hero at 320–1024px. Fresh Android/iOS exports passed, the local Android bundle returned HTTP 200 and Expo Go was reloaded. Logs are `/tmp/codinghubs-home-learning-compact-{tests,android,ios}.log`; prior source is backed up at `/tmp/codinghubs-home-learning-before-compact.zip`. Physical-device sizing and authenticated resume/playback interactions still need manual checks.

Profile now uses the same compact screen/header spacing as Explore. The decorative banner is replaced by a 48px photo/name row, with a 20px name, 14px section headings, 13px body/link text, 12px metadata, 12px card padding and small inline stats. Career details, account editing, links, certificates and sign-out remain available. Drawer labels are 14px (previously 26–30px), icons 18px, with 16px gutters and less vertical padding. Text still follows system font scaling, and actionable rows retain at least 48px touch height. Profile API queries/save handlers and drawer destinations, animation and Android-back handling are preserved.

This Profile/drawer update passed TypeScript, all 28 mobile regression tests and fresh Android/iOS exports. The local Android development bundle returned HTTP 200, and Expo Go was reloaded. Logs are `/tmp/codinghubs-profile-drawer-{tests,android,ios}.log`; the prior source is preserved at `/tmp/codinghubs-profile-drawer-before-compact.zip`. Physical-device sizing, large text and profile edit/sign-out interactions remain manual checks.

- `mobile/src/theme.ts`, `icons.tsx`, `ui.tsx`: light blue-gray surfaces, navy typography, white 18px cards, round badges, blue-to-navy gradient pill buttons with a white arrow circle, shared DM Sans typography and locally bundled Material Symbols Rounded.
- `mobile/src/reference-components.tsx`, `LearningHero.tsx`, `app-header.tsx`: educational brand mark, dashed divider, responsive spaceship artwork, softly floating blue accents, classroom and course navigation cards. Text is darker than the reference's secondary gray to meet normal-text contrast requirements. Decorative icons are hidden from accessibility services, and reduced-motion preferences disable floating animation.
- `mobile/src/drawer.tsx`: full-screen menu sliding from the right, large course and account links, scrollable content, safe areas and reduced-motion support.
- `mobile/app/_layout.tsx`, student layouts, login and tab screens: local font loading, consistent native headers and tabs, educational headings, search and expandable course filters. Login/register behavior is preserved. Font-loading errors release the splash screen instead of blocking app startup indefinitely.
- `mobile/src/LmsLibrary.tsx`, `EnrollmentCard.tsx`, course overview and series screens: matching educational cards and icons with shared published-content labels. Course labels show actual published counts or identify a curriculum still in preparation.

The only new runtime dependency for this visual change is the SDK-compatible `expo-linear-gradient`; its lockfile is included. Font packages already in the app are retained to preserve existing work. No paid service or new infrastructure is required.

## Assets and licenses

- The supplied spaceship PNG is bundled unchanged at `mobile/assets/images/theme/spaceship.png`: <https://pub-e68758f43067417dba612b2371819aa1.r2.dev/viktor-components/alien-spaceship.png>.
- DM Sans comes from the official Google Fonts repository. Four static weights (400, 500, 600, 700) are bundled with distinct PostScript names for native font registration. See `mobile/assets/fonts/DM-Sans-OFL.txt`.
- Material Symbols Rounded comes from Google's official material-design-icons repository, pinned to fill 1, weight 400, optical size 24, grade 0 and subset to the app's 26 glyphs. See `mobile/assets/fonts/Material-Symbols-LICENSE.txt`.
- Fonts and artwork are local assets; rendering does not depend on an external font server. Coding Hub's educational brand mark replaces the example agency logo and navigation.

## Verification

Run from `mobile/`:

```sh
npm run typecheck
node --experimental-strip-types --test tests/*.test.mjs
npm run bundle:android
npm run bundle:ios
```

The focused theme checks verify normal-text contrast and that the artwork's focal point stays visible and centered for 320–1024px viewports in both hero sizes. LMS tests cover course routing/access, playlist selection, real assessment categories, content labels and safe video messages/navigation. `artifacts/mobile-reference-theme/font-verification.json` records all 26 icon glyphs and the four distinct font registrations.

Final verification on 8 December 2026: TypeScript passed; all 18 tests passed; Android (1,325 modules) and iOS (1,330 modules) production exports passed. The running Expo Android development bundle returned HTTP 200 and contained the updated hero, course discovery copy and local font names. A reload was sent to Expo Go. Logs and the change/dependency comparison are saved under `artifacts/mobile-reference-theme/`.

The subsequent blue palette update passed TypeScript, all 18 tests (including white-on-blue, blue-link and dark-on-yellow contrast), and fresh Android/iOS exports. Expo Go was reloaded again. This update changes presentation only and adds no dependencies. Export logs are `/tmp/codinghubs-mobile-blue-android.log` and `/tmp/codinghubs-mobile-blue-ios.log`.

Device visual checks still require Expo Go or a development build: login and register, 320px-equivalent and large-text layouts, right-side menu open/close and Android back, course search/filter, enrolled video playback, lesson scroll and notes, and reduced motion. Native exports demonstrate successful bundling; they do not establish manual device rendering or playback.

The dependency audit found three existing moderate advisories involving Expo/fingerprint/minimatch and no high or critical advisories. Comparing against the source backup confirms the theme installation added only `expo-linear-gradient`; it did not change existing dependency versions. No forced dependency upgrades were applied.

The pre-theme mobile source is preserved in `artifacts/mobile-reference-theme/before-pq9e4oi0/mobile-before.zip`. This change does not publish content or modify production data.
