# Coding Hub Learn video series

A learning course can carry an ordered video series, such as a full AI Engineer playlist. Learners watch the videos in order. Each video unlocks after the previous one is watched, the portal shows series and per-video progress, and finishing every published video issues an institute certificate automatically.

## Add a series

1. Upload each video to YouTube with visibility **Unlisted**. YouTube hosting keeps the bandwidth cost at zero.
2. In the admin panel, open **Learning platform → Video series**. Create a series, or open an existing course with **Manage videos**.
3. Under **Add a video**, paste the YouTube link (`youtu.be`, `watch?v=`, `embed`, `shorts` or the 11-character ID), then enter the title, duration (`mm:ss`, `hh:mm:ss` or seconds) and an optional summary. The thumbnail preview confirms the link. Leave **Published** ticked to show it to learners once the course is live.
4. Use the arrows to change the episode order, **Edit** to correct a video, and **Unpublish** to hide one. A video that learners have started cannot be deleted, so their progress and certificates stay intact.
5. Select **Publish course**. A course without modules needs at least one published video; a course with modules still needs every lesson published. **Take offline** hides it again.
6. New series start free. For a paid series, map the commerce course and enable **Requires enrollment** in Django admin (**Learning → Learning courses**) before publishing.

The panel needs staff permissions for learning courses and video lessons; publishing also needs the lesson publication permission. Every change is recorded in the audit log. Django admin's **Video lessons** inline on a learning course remains available.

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
