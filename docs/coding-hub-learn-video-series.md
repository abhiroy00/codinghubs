# Coding Hub Learn video series

A learning course can carry an ordered video series, such as a full AI Engineer playlist. Learners watch the videos in order. Each video unlocks after the previous one is watched, the portal shows series and per-video progress, and finishing every published video issues an institute certificate automatically.

## Add a series

1. Upload the video to YouTube. **Unlisted** is fine; YouTube hosting keeps the bandwidth cost at zero.
2. In the admin panel, open **Learning platform → Video series**. Create a series, or open a course with **Manage videos**.
3. Paste the YouTube link under **Add a video**. The title and length fill in from YouTube; correct them if needed. Select **Add to series**.
4. A course with at least one visible video can be published in the portal and mobile app while its written curriculum is still in progress. Students see only published lessons; draft lessons and empty modules remain hidden. A lesson-only course still needs every lesson and module to meet the normal publication rules. **Take offline** hides the whole course; staff can publish it again while its content remains ready.
5. Use the arrows to change the episode order, **Edit** to correct a video, and **Hide from students** to remove one from view. A video that students have started cannot be deleted, so their progress and certificates stay intact.

New series are free, and a case-insensitive duplicate course title is rejected. A course that requires enrollment keeps the explicit **Publish course** step and needs its commerce course mapped in Django admin first.

The panel needs staff permissions for learning courses and video lessons; taking a course live also needs the lesson publication permission. Every change is recorded in the audit log.

Use **Delete** in the series list to archive an unused course. It disappears from the active list and student catalog, while videos, lessons, progress and certificates remain stored. **View archived series** lets staff restore it offline.

## Learner experience

In the Student Portal, select a course title in **Courses** or **My Learning**. An accessible video course opens its player at `/lms/videos/{course_slug}` with the next unfinished episode selected and the playlist beside the player. Episodes display available, completed and locked states. The next episode opens after the current one is watched. Courses with written material also offer **Read lessons**, and students who need access see enrollment options.

The Android and iOS app has the same series screen, opened from the catalog or a My Learning card. It plays the YouTube embed in `react-native-webview` with `https://codinghubs.in` as the page origin and reports progress to the same API. Expo Go includes this module. A development or store build needs a rebuild after the dependency was added.

## Rules the server enforces

- `GET /api/learning/courses/{slug}/videos/` returns the series. It requires sign-in and course access. A locked video's YouTube ID is not returned.
- `POST /api/learning/videos/{id}/progress/` records `{"position": seconds}`. It rejects a locked video. Watched time advances only through continuous playback: each report may add at most twice the wall time since the previous report, capped at 30 seconds, plus 5 seconds. Seeking ahead does not count. The player resumes at the last accepted position while the server keeps the furthest watched point as the skip guard.
- A video is complete at 90 percent watched. Completing every published video issues one certificate with the learner's account name and the course title. It appears under **Certificates** with PDF download and public verification.
- The LMS video player retains YouTube's available keyboard, fullscreen and playback-speed controls, and offers explicit Previous/Next lesson actions. Next stays disabled until the API unlocks that episode; previous episodes remain available for review.

## Video learning workspace

Learners can write timestamped notes, edit or delete them, and save named bookmarks while watching a published video. These records belong to the signed-in learner and are available on any client using the shared API. The server checks course access and the same sequential video unlock rule before returning or changing them. Course revocation, unpublishing, or locking a later episode removes its notes and bookmarks from the learner's available workspace.

Video notes and bookmarks use `/api/learning/video-notes/` and `/api/learning/video-bookmarks/` for paginated Notebook views, plus per-video endpoints for the player. The Notebook supports search and course/module/lesson filters. `/lms/notebook` exports all, course, or lesson notes through the browser print dialog, where the learner can save a PDF. `/lms/bookmarks` lists saved moments and links back to the player at the selected timestamp. The `B` shortcut opens bookmark creation when focus is outside an input.

Staff can associate a video with one module belonging to its own course in the video editor. This optional link powers Notebook module filters; changing it does not move the video or change access rules. The player Resources tab reads existing published lesson references, code examples, assignments, practice questions, and course links. Draft curriculum and quiz answers are not exposed. Resources are not fetched or copied from third-party sites.

Migration `0012_videolesson_module_videobookmark_videonote` adds the optional video/module association and private timestamped records. Apply it with the normal Django deployment migration step before serving the new LMS client.
- Staff can revoke or reissue the certificate through the existing certificate admin. Revocation does not trigger another automatic issue. Ask learners to set their full name on the Profile page before they finish a series, because it appears on the certificate.

## Limits

An unlisted YouTube link can be shared. Anyone with the link can watch the video outside the portal, but progress, unlock and certificates are granted only through the authorized API. Use signed private hosting, which has a recurring cost and needs founder approval, if the video content itself must be protected.
