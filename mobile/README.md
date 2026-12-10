# Coding Hub Learn Mobile

**Latest Watch video behavior:** Public courses now use direct in-app playback in demo mode, with no second username/password form. This requires the new backend `public-videos/` endpoint to be deployed. Existing real accounts keep their authenticated playback/progress. See [direct public playback and deployment scope](../docs/mobile-direct-public-video.md).

**Native playback:** Course → Watch videos stays inside the app. Demo users can select **Sign in to watch**, enter their existing LMS username/password in the native form and return to the same course player. Demo browsing remains available. A real session is securely restored even when the development demo option is enabled. The video player no longer opens a browser/YouTube fallback; playback errors offer an in-app retry. See [native LMS video flow](../docs/mobile-native-lms-video.md).

**Latest demo behavior:** Demo login browses the live public LMS catalog in Courses, Home discovery and My Learning → All content. Course metadata and published video/lesson counts come from an anonymous read of the existing API; no sample entries count as live courses. My Learning → Demo classroom keeps local practice available. Private playback and study still require real LMS sign-in. See [public library in demo mode](../docs/mobile-demo-public-library.md).

The Android and iOS app uses Expo, Expo Router, React Native, TypeScript and TanStack Query. It uses the same Django API and student account as the web portal.

From this directory, install the locked dependencies and start Metro.

```powershell
npm ci
npm start
```

The default API base is `https://codinghubs.in/api`. For development, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_BASE_URL` to the address the device can reach. A physical phone needs the computer's LAN address. The Android emulator can use `http://10.0.2.2:8000/api` for a local Django server. Production targets use HTTPS.

Sign-in with Google needs its own native OAuth client ids set in `.env.local` (`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`); the button stays hidden until they're set. See the [mobile pilot guide](../docs/coding-hub-learn-mobile.md) for how to create them and why the website's web client id can't be reused.

Run `npm run typecheck`, `npm run bundle:android` and `npm run bundle:ios` to verify the source and platform bundles. Use Expo Go or a development build on each platform to exercise secure token storage, video, and reminder permissions on the device.

See the [mobile pilot guide](../docs/coding-hub-learn-mobile.md) and [AGENTS.md](../AGENTS.md).

The [December mobile upgrade handoff](../docs/mobile-platform-upgrade.md) records the current screens, API changes, admin steps, checks and remaining device/staging work. **Home now has one compact class banner**, following the latest founder instruction. It opens an accessible LMS video series; the development demo opens a clearly attributed public sample video. The five tabs are Home, Courses, My Learning, Practice and Profile. Projects, offline notes/PDFs, lesson doubts and certificate applications are accessible within the learning workspace.

The Career profile screen uses `expo-image-picker` (photo library only; camera and microphone permissions are removed) and `expo-document-picker`. Expo Go includes both. Rebuild development and store builds after pulling these dependencies.

**My learning → All content** lists the complete LMS catalog, including curriculum-only courses, with Videos/Lessons filters and direct study buttons. **My courses** keeps personal enrollments. **Explore** also lists active course pages published in Admin → Courses and opens their current page in the app. Admin → Learning platform → Video series feeds the native video catalog after publication. These catalogs refresh every 60 seconds while open. Notes, bookmarks, assessments and progress use the shared account API; no learning content is copied into a mobile-only database. The official Coding Hubs logo is used in app headers, sign-in, drawer and splash; the Hub mark is the launcher icon.

The native reader reuses the web lesson types and approved diagram definitions from `frontend/src/learning/`. Keep the repository's `frontend/` and `mobile/` folders together when building; `metro.config.js` registers the shared definitions. Run native content/player regressions with `node --experimental-strip-types --test tests/*.test.mjs` from this directory. See [mobile LMS content parity](../docs/mobile-lms-content-parity.md) for coverage and device checks.

Published content uses the same API as the LMS: catalog, curriculum and enrollments refresh every 60 seconds while the app is foregrounded and the query is observed, and on mount/foreground even if cached data is fresh. After an error, foreground polling backs off to five minutes and returns to one minute after recovery; manual, mount and foreground refresh remain available. Lessons and playlists fetch their current data when reopened; they are not polled while editing or watching. Run `npm test` for the content, synchronization and video regression suite; the mobile CI job runs it before exporting Android/iOS. New courses and supported lesson/video content do not require an app rebuild. New content formats or features may require native implementation and an app update.

The current mobile interface uses a light learning workspace inspired by Stenoshala: white cards, a soft background, blue navigation/actions, grouped learning tools and Coding Hubs navy/yellow branding. Login, Home, catalog, tabs, headers and the account menu use the same theme. The rainy skyline, glass login, background video and post-login cinematic intro have been deleted. See [mobile workspace redesign](../docs/mobile-stenoshala-redesign.md) for scope and verification.

The running preview currently uses a local demo account (`EXPO_PUBLIC_DEMO_LOGIN=1`), as requested. Select **Email** (`demo@codinghubs.in`) or **Mobile number** (`9876543210`) with password `demo1234`; the selected sample details are prefilled. OTP `123456` is also available. Demo sessions show isolated sample learning data. See [email/mobile demo sign-in](../docs/mobile-email-mobile-demo.md). Set the flag to `0` and restart Expo to use real LMS accounts/content. The login has a compact, centered form with one heading. Roadmap and institute certificates are both available; **Learning resources** opens the same Visual Lab, interview prep, project and career destinations linked by the web LMS. See [live content and login update](../docs/mobile-live-library-login.md).

For an isolated local sample preview, set `EXPO_PUBLIC_DEMO_LOGIN=1` in ignored `.env.local` and restart Metro. Use a sample mobile/WhatsApp number or email with OTP `123456` or password `demo1234`. This development-only mode uses isolated, in-memory sample lessons and never authenticates to the production API; production bundles always disable it. Successful sign-in opens Home directly. The OTP is a local demo; production authentication keeps its existing username/password and registration flow.
