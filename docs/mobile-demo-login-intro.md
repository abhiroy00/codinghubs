# Mobile demo login and cinematic intro

> Historical design record. Superseded on 9 December 2026 by the [light mobile workspace](mobile-stenoshala-redesign.md). The cinematic background and intro have been deleted.

## Scope and behavior

The requested entry flow is sign-in → cinematic welcome → student app. The founder approved a demo for now, supporting mobile, email and WhatsApp with either OTP or password. No authentication provider, production account, backend schema or payment integration was added.

Set `EXPO_PUBLIC_DEMO_LOGIN=1` in `mobile/.env.local`, then restart Metro. That file is ignored. Use sample contact details, OTP `123456`, or password `demo1234`. `__DEV__` must also be true; release exports always disable demo authentication even when the environment flag is present. Set the flag to `0` to restore the existing real username/password login.

Demo mode does not send SMS, email or WhatsApp messages. It neither reads nor deletes an existing real SecureStore login. Its API boundary serves only an independent in-memory sample classroom, notes, progress, quiz and profile. Unknown operations fail with an explicit demo message, without forwarding to the real API. Logout and a full app reload discard demo data. Real LMS accounts, content and existing server authorization remain in use when demo mode is off; real contact/OTP sign-in still needs a delivery provider and backend implementation.

Fresh successful sign-in/registration sets an intro gate; student routes and notification navigation wait until it finishes or is skipped. A previously restored real login retains the existing direct entry behavior. Logout closes both intro and student routes. The demo opens at sign-in on each full app launch.

## Reference adaptation

The supplied Harborlux prompt is adapted to an educational native entry screen, using Coding Hub branding and “A new way to / Learn” rather than real-estate copy. The founder's subsequent request extends its imagery and colors throughout the student app; see [full-app cinematic theme](mobile-cinematic-theme.md). Compact educational navigation is retained.

- `CinematicScene.tsx` aligns the supplied sky, city and transparent foreground in a centered 16:9 cover stage. Split doors reveal the aerial still and accelerated tilt video, followed by staggered headline letters and the settling foreground, on a shared 7.4-second clock.
- `use-cinematic-rain.ts` crossfades two players before the supplied rain clip's color drift. The sign-in backdrop adds gentle automatic depth drift. Native touch controls replace desktop hover and pointer behavior; no sensor permission is needed.
- `DemoLogin.tsx` uses native Inter fonts, a dark glass panel, three contact tabs, OTP/password selection and the reference pink action color. The form scrolls when the keyboard or larger system fonts need space. Controls retain 48-point minimum heights.
- `cinematic-assets.ts` keeps the exact five resizer URLs and two direct video URLs supplied by the founder. Assets remain remote and are not re-hosted. Native Inter TTFs come from the already installed font package; browser WOFF2 is not used in React Native.

The intro starts after image prefetch and tilt readiness plus 120 ms, with a five-second loading fallback. Skip remains available; a separate 20-second route failsafe prevents a permanent gate. Reduced Motion skips the intro and disables continuous background motion. Backgrounding pauses the animation/player loop. Timers/listeners and players are cleaned up on exit.

The reference videos total about 16.8 MB before images and streaming overhead. An internet connection is required for the supplied scene; unavailable media can leave a plain dark backdrop, but the form and Skip still work. Native video decoding, blur performance, text overlap and exact timing require physical-device verification; this is a mobile adaptation rather than a claim of desktop pixel equivalence.

## Files and verification

Auth integration: `mobile/src/api.ts`, `auth.tsx`, `demo-mode.ts`, `demo-session.ts`, `app-entry.ts`, `app-header.tsx`, `mobile/app/_layout.tsx`, `login.tsx`, and `intro.tsx`. Scene/form files are listed above, with geometry/colors in `cinematic-model.ts`. The only added package for this entry-flow change is Expo-compatible `expo-blur`, recorded in `package.json` and the lockfile. Inter and Expo Video were already installed.

Automated checks cover production demo disablement, all six contact/method combinations, input failures, local data/session isolation, unknown-operation rejection, notes/quiz behavior, entry guards, and portrait/landscape stage geometry. Run from `mobile/`:

```sh
npm test
npm run typecheck
npm run bundle:android
npm run bundle:ios
```

Final implementation checks on 8 December 2026: all 35 tests passed, TypeScript passed, Android and iOS production exports passed, and `git diff --check` passed. The running Metro server also returned a compiled Android development bundle containing the cinematic modules and enabled demo flag. Lockfile comparison against the pre-task backup confirmed only `expo-blur` was added; no existing dependency was upgraded.

All seven supplied media URLs returned HTTP 200 during implementation. A vivo V2025 (Android 13) subsequently connected to Expo Go. Read-only native-inspector checks confirmed the mounted intro followed by Home after a full reload, with no JavaScript exceptions in the subsequent intro/Home observation windows. One earlier running-preview check reported a released Expo Video object during reload; it did not recur after the full reload. That transient was not assigned a proven cause or hidden by a catch; recheck Fast Refresh while changing video components.

Android and iOS exports validate bundling, not actual device playback. No Android SDK/emulator or iOS simulator is available in this workspace. Native-inspector checks do not establish visual smoothness or correct video frames. On a phone, visually verify contact/method switching, invalid credentials, keyboard scrolling, intro/Skip, logout, foreground/background, Reduced Motion and slow/offline media. No production deployment or push is part of this change.
