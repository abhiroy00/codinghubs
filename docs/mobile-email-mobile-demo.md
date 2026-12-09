# Email/mobile demo sign-in

**Later update:** The founder chose to retain demo login while browsing real public LMS courses. Discovery now reads live public metadata; local sample work stays isolated. This supersedes the sample-only library behavior below. See [public library update](mobile-demo-public-library.md).

On 9 December 2026, the founder requested email and mobile sign-in while continuing with a demo account for now. The local preview is therefore back in demo mode; this supersedes the preview-mode choice in the preceding live-library report.

The concise login now has two tabs, Email and Mobile number, with password sign-in selected initially. The corresponding sample ID and password are prefilled. Selecting another channel or method resets stale OTP/error state. Editing an identifier clears the secret. Optional OTP remains available and is explicitly local: no message is sent.

- Email: `demo@codinghubs.in`
- Mobile: `9876543210`
- Password: `demo1234`
- Optional demo OTP: `123456`

`DEMO_CONTACTS` in `mobile/src/demo-session.ts` supplies the advertised sample IDs to `DemoLogin.tsx`. `LoginShell.tsx` retains a simple Sign in heading and Demo account subtitle. Ignored `.env.local` has `EXPO_PUBLIC_DEMO_LOGIN=1`; other environment entries are preserved. The existing production guard still prevents demo authentication in production builds.

This implements both identifiers for the current demo flow. Production account login remains its existing username/password contract; no production email/phone lookup, OTP service, account creation, login or data mutation was added. Demo sessions use sample courses and local progress. The real LMS integration is retained and can be restored by setting the demo flag to `0` and restarting Expo.

Verification: TypeScript and all 33 mobile regressions passed. Both advertised sample contacts were exercised against the demo session with the advertised password, sample-library read and logout. Android and iOS exports passed. The connected vivo V2025 mounted Home/LmsLibrary with the demo classroom after Expo was restarted; no JavaScript exceptions appeared in the observation window. The user's current phone session was preserved during read-only inspection. This does not establish visual correctness for every keyboard or device size.

Logs: `/tmp/codinghubs-email-mobile-demo-{tests,android,ios}.log`. Pre-change files are backed up in `/tmp/codinghubs-before-email-mobile-demo.zip`. No backend, dependency, deployment or paid-service changes were made.
