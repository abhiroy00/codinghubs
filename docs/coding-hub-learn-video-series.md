# Coding Hub Learn video series

A learning course can carry an ordered video series, such as a full AI Engineer playlist. Learners watch the videos in order. Each video unlocks after the previous one is watched, the portal shows series and per-video progress, and finishing every published video issues an institute certificate automatically.

## Add a series

1. Upload each video to YouTube with visibility **Unlisted**. YouTube hosting keeps the bandwidth cost at zero.
2. In Django admin, open **Learning → Learning courses** and select the course. Under **Video lessons**, add a row for each video with its position, title, summary, YouTube link and duration (`mm:ss`, `hh:mm:ss` or seconds). The link may be a `youtu.be`, `watch?v=`, `embed` or `shorts` URL, or the 11-character ID.
3. Tick **Is published** on the videos that are ready. Learners see only published videos, in position order.
4. A course with no modules can be published with **Publish complete courses** once it has a published video. A course that also has modules still needs every lesson published.
5. For a paid series, map the commerce course and enable **Requires enrollment**, as for any restricted course. The series page then requires eligible enrollment.

## Learner experience

In the Student Portal, select a course title in **Courses** or **My Learning**. An accessible video course opens its player at `/lms/videos/{course_slug}` with the next unfinished episode selected and the playlist beside the player. Episodes display available, completed and locked states. The next episode opens after the current one is watched. Courses with written material also offer **Read lessons**, and students who need access see enrollment options.

The Android and iOS app has the same series screen, opened from the catalog or a My Learning card. It plays the YouTube embed in `react-native-webview` with `https://codinghubs.in` as the page origin and reports progress to the same API. Expo Go includes this module. A development or store build needs a rebuild after the dependency was added.

## Rules the server enforces

- `GET /api/learning/courses/{slug}/videos/` returns the series. It requires sign-in and course access. A locked video's YouTube ID is not returned.
- `POST /api/learning/videos/{id}/progress/` records `{"position": seconds}`. It rejects a locked video. Watched time advances only through continuous playback: each report may add at most twice the wall time since the previous report, capped at 30 seconds, plus 5 seconds. Seeking ahead does not count, and the player returns the learner to the furthest watched point.
- A video is complete at 90 percent watched. Completing every published video issues one certificate with the learner's account name and the course title. It appears under **Certificates** with PDF download and public verification.
- Staff can revoke or reissue the certificate through the existing certificate admin. Revocation does not trigger another automatic issue. Ask learners to set their full name on the Profile page before they finish a series, because it appears on the certificate.

## Limits

An unlisted YouTube link can be shared. Anyone with the link can watch the video outside the portal, but progress, unlock and certificates are granted only through the authorized API. Use signed private hosting, which has a recurring cost and needs founder approval, if the video content itself must be protected.
