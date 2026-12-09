# Courses and videos inside the mobile app

**Superseded video gate:** The latest founder request removes the extra sign-in prompt when watching public videos in demo mode. The new public playback API and native path are documented in [direct public playback](mobile-direct-public-video.md). The real account/session support below remains available from the initial app login.

9 December 2026. The founder requested that course details and videos open inside the app instead of on the website.

## Flow

1. Browse the public Courses catalog while signed into the local demo, or use **Use my LMS account** on the initial sign-in screen.
2. Open a course and select **Watch videos**. This always uses the native `/series/[course]` route.
3. A demo session sees **Sign in to watch**. The native `/lms-sign-in` form accepts the existing LMS username/password; a failed request leaves demo browsing intact.
4. Successful authentication stores the real session securely, clears demo work/query caches and returns to the requested native course or series. Only approved native destinations and a validated course slug are accepted as return targets.
5. The existing series API supplies ordered lessons, locked/unlocked state and server progress. The embedded native player resumes the selected video and reports progress through the existing API. Session restoration and refresh continue working when the development demo option is enabled.

No course/video action redirects to the LMS website. The embedded YouTube player no longer calls `Linking.openURL` for navigation and has no external playback fallback. A provider/network failure remains inside the app with Retry. Course resource links, account recovery and enrollment destinations outside this video flow retain their existing behavior.

## Boundaries

- A local demo identity cannot authenticate to the shared LMS or unlock protected/enrollment-only content. Real video playback requires the learner's own existing account and server-authorized access. No backend permissions, enrollment checks or sequential completion rules were changed.
- Demo login remains available. Successful real sign-in changes the active session; it does not require changing the build's demo flag or restarting Expo. Production builds still disable local demo authentication.
- Provider restrictions can prevent a particular video from embedding. This implementation does not bypass them or claim every published provider source was tested.
- No real account credentials were supplied or entered by the agent. No production deployment or protected API mutation was performed.

## Implementation and checks

The API now distinguishes demo availability from the active session. Token persistence must succeed before switching out of demo; failed credentials/storage leave demo intact. Outstanding sign-in results cannot undo logout, and concurrent sign-ins cannot overwrite the accepted stored session. Real tokens are restored, refreshed and cleared on logout even in a demo-enabled development build.

Changes cover `api.ts`, `auth.tsx`, the native LMS sign-in route, course/library watch actions, the video route, active-account labels, player fallback behavior and a safe native destination helper. Profile editing and certificate form identity are reset when switching accounts. No dependencies or server schema changes were required.

Ten focused tests execute the actual API module with mocked platform storage and network. They cover demo-to-real handoff, invalid credentials, secure-store failure, logout during authentication/storage, concurrent sign-ins, real restore/refresh/expiry and native return-target validation. Live private playback, device navigation after sign-in and cross-device progress still need verification using a real LMS account on a connected phone.

Final local checks: TypeScript passed; all **78 mobile tests passed**; Android and iOS Expo exports passed; `git diff --check` passed. These exports are JavaScript/assets, not signed APK/IPA packages. Logs are retained under ignored `artifacts/mobile-platform/verification/`.

Single-login follow-up: an already authenticated learner now skips the LMS sign-in route automatically and returns to the intended native course/video. Additional tests verify that courses, video, progress and certificates share one login and simultaneous expired-token requests share one silent refresh. All 80 mobile tests, TypeScript and both platform exports pass. Broader entitlement changes (all paid courses or live access from the local demo) are pending the founder's explicit access-policy choice; no server grants or course restrictions changed in this follow-up.
