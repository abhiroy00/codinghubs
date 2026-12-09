# Mobile home course showcase

Status, 8 December 2026: the showcase has been removed from Home to restore the previous custom dashboard. Home again leads with the existing header, streak banner, continue-learning card and learner statistics. Showcase source and artwork are retained for recovery; the catalog remains available through the Catalog tab. This document records the optional showcase implementation below.

## Objective and scope

Adapt the supplied folding-bike configurator reference to the existing native student Home screen: a prominent illustrated course, smaller side previews, a colored pill, sans/italic title pairing, counter and circular arrows, and an expanding course-details surface. Keep the rest of the learner dashboard and its shared API behavior.

This is a React Native implementation for Expo Go, rather than the reference's standalone HTML. The existing Inter and Playfair fonts are reused. The showcase appears near the top of Home and uses up to eight courses from the existing catalog. The reference's physical-product options become Overview, Skills and Format tabs populated from real course records. The plus opens details; the final action opens the existing learning or enrollment journey. No shopping bag, price, enrollment grant or fabricated course record is introduced.

## Files and decisions

- `mobile/app/(student)/(tabs)/index.tsx`: Home placement, catalog loading/retry and empty state.
- `mobile/src/course-showcase.tsx`: native pill, illustrated row, title, counter, controls and horizontal gesture handling.
- `mobile/src/use-course-showcase.ts`: animation lifecycle, one queued direction, details morph and autoplay.
- `mobile/src/course-showcase-model.ts`: subject palettes, wraparound navigation and responsive slot geometry.
- `mobile/src/course-art.tsx`: native crop of a bundled three-column/two-row sprite sheet; no remote image requests.
- `mobile/src/course-showcase-details.tsx`: actual course title, summary, skills, lesson/video counts, effort and access label.
- `mobile/assets/images/courses/course-artwork.png`: five generated subject illustrations in one 1536×1024 RGBA sheet, approximately 1.6 MB.
- `mobile/tests/course-showcase.test.mjs`: wraparound/empty catalog, subject mapping and responsive geometry checks.

The palette follows Coding Hub navy, blue and yellow. Subject mapping is decorative and does not affect curriculum or access. Native images animate with the row; the selected pill fades between courses. Horizontal dragging follows the finger, while vertical movement remains available to the parent scroll view. Autoplay advances every 6.5 seconds and has a pause/play control. Manual navigation and opening details pause autoplay. Reduced motion, a screen reader, an unfocused Home tab or a backgrounded app suppress autoplay. Motion subscriptions and animations clean up on unmount. Interactive controls have labeled 48-point targets.

Existing in-progress mobile redesign work was present before this change and preserved. No dependencies, API endpoints or backend policies were added by this task.

## Image provenance and prompts

Generated and edited with the built-in imagegen tool, with transparent background enabled. The selected cleaned image is saved in the repository at `mobile/assets/images/courses/course-artwork.png`; the initial generation remains outside the repository. Empty grid boundaries and all four canvas corners were checked for zero alpha. The generated image was inspected visually. No Python image editing was used.

Generation prompt:

> Use case: stylized-concept. Create a production asset sprite sheet for the Coding Hub Learn mobile course carousel. A perfectly regular 3-column by 2-row grid, 1536x1024 canvas, each cell exactly 512x512, transparent background. Each object centered within its cell with at least 65px clear margin on all sides; all objects fully contained within their own cell, no overlap. Cohesive premium playful studio 3D clay-and-glass illustration style with cobalt #2563EB, deep navy #153B73, warm yellow #F4C542, off-white materials, soft ambient shadows. TOP LEFT: a friendly small ivory AI robot with cobalt visor and floating neural orbit, sitting beside a tiny blue computation cube. TOP MIDDLE: an open navy laptop showing simple abstract cobalt and yellow code bars (no readable text), yellow curly-brace shaped sculpture next to it. TOP RIGHT: a glossy deep blue circular chart platform with translucent rising cobalt and yellow data columns and a yellow orbit. BOTTOM LEFT: sculptural ivory cloud with blue server blocks and small yellow connector nodes. BOTTOM MIDDLE: a cobalt shield with a small yellow padlock and ivory circular base, cyber security learning. BOTTOM RIGHT: leave entirely empty and transparent. Orthographic slightly isometric front view, elegant polished editorial product renders, visually substantial silhouettes, no frames, no card backgrounds, no labels, no typography, no logos, no watermarks. True transparent alpha throughout empty space.

Cleanup prompt applied to the initial generated image:

> Edit this 1536x1024 3x2 sprite sheet. Preserve all five 3D objects, their exact placement, size, colors and individual detail. Remove EVERY background haze, glow, dark vignette, colored atmospheric shadow, checker or opaque pixel between and around objects. The entire bottom-right 512x512 cell must be fully transparent and empty. All space around objects in each 512x512 cell must be fully transparent alpha=0, especially at ALL canvas edges and grid boundaries. Keep only the solid robot/laptop/chart/cloud/shield objects and their small attached ornaments; use clean cutout silhouettes with no rectangular backgrounds and no cast shadows beyond the object bases. This is a transparent PNG asset for compositing on bright light gray backgrounds. Do not add any new elements. Keep 1536x1024 exact canvas and 512x512 cells.

## Verification

- `npm --prefix mobile run typecheck`: passed.
- `node --experimental-strip-types --test mobile/tests/course-showcase.test.mjs`: three tests passed. Node emits an informational module-type warning; the package configuration was preserved.
- `npm run bundle:android -- --max-workers 2` in `mobile/`: passed; includes the bundled artwork.
- `npm run bundle:ios -- --max-workers 2` in `mobile/`: passed; includes the bundled artwork.
- `git diff --check`: passed.
- The running Expo server returned the Coding Hub Learn Android manifest successfully.

A physical-device visual/interaction check remains required. This environment has no iOS Simulator or browser automation tools. In Expo Go, reload Home and verify swipe versus vertical scroll, previous/next wraparound, the three details tabs, Back, course/enrollment navigation, pause/play, larger system text, screen reader and reduced-motion settings. Check an empty catalog, one course and catalog failure separately. Bundle success is not a claim of device interaction verification.
