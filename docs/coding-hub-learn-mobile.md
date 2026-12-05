# Coding Hub Learn mobile app

Students use their existing account or register from the sign-in screen. The native app stores JWTs in Expo SecureStore. Access tokens refresh through the shared Django API. Sign-out clears device credentials and scheduled class reminders and attempts to revoke the current refresh token.

Use Home to resume learning and open Class reminders. Catalog lists academy courses and available curriculum. My courses shows the student's enrollments and completion counts. The lesson player supports approved HTTPS video, transcripts and resource links. Learners can complete lesson parts, answer quizzes, submit assignment evidence and revisit educator feedback. Profile shows current account details, name editing and issued institute certificates.

Class reminders use the student's timetable and schedule a local device notification after the student requests it. A reminder is scheduled about ten minutes before the class, or shortly after setting it if the class is closer. Device delivery timing depends on operating-system scheduling. Remote push delivery follows in the live classes and notifications phase.

## Pilot verification

Use a staging account enrolled in a mapped course with published lessons and a scheduled class. On each platform, verify sign-in, app-restart restoration, an enrollment resume link, video playback, saving a lesson part, a quiz submission, assignment submission and review history. Then set a class reminder, sign out and confirm the app returns to sign-in. Use a second account to check that the previous account's learning data is cleared. Native install and device verification require an Android emulator or device and an iOS device or macOS simulator.
