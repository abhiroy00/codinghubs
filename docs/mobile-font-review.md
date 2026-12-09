# Mobile typography, source and player review

Reviewed on 9 December 2026. This is a source/design audit and license inventory, not a claim of completed device accessibility or playback testing.

**Integration update, 9 December:** The audit below records the earlier source state. The final root loader now loads Inter 400/500/600/700 and Material Symbols only; unused Inter 300 and DM Sans loads were removed. The series player now restores `last_position` separately from furthest watched progress, pauses/unmounts on background or blur, and attempts a final checkpoint from the latest bridge position. Visibility/pagehide checkpoint handlers and completed-video autoplay prevention were added. Nine player VM tests pass. Actual provider playback and iOS/background behavior still require device verification. See [current handoff](mobile-platform-upgrade.md).

## Font decision

**Keep the existing bundled Inter family.** Use Regular for body text, Medium for controls/metadata, Semibold for section/course titles and Bold sparingly. The app already uses these roles through `mobile/src/theme.ts`. A quieter hierarchy, shorter labels and adequate wrapping address the founder's professional, low-text brief without introducing another font.

| Candidate | Available evidence | Fit and decision |
| --- | --- | --- |
| Existing Inter | Installed `@expo-google-fonts/inter` 0.4.2; actual TTF files and OFL inspected; current app uses Inter tokens | Retain. Keeps current line metrics and avoids adding another family or runtime network request. Its official project describes UI/text applications and text-focused design. [Inter project](https://rsms.me/inter/) |
| Platform default | No extra font asset is needed if custom `fontFamily` is omitted; actual appearance varies by platform | Useful fallback and a future comparison baseline. Do not replace Inter across the app without device review of line wrapping, numbers and icons. No platform font binary is copied or redistributed by this audit. |
| Manrope | Official Google Fonts metadata identifies a sans-serif variable font, weight axis 200–800; OFL checked. It is not installed in this mobile project | A possible later specimen comparison, not an automatic upgrade. No new Manrope dependency, binary or remote stylesheet was added. [Metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb), [OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/OFL.txt) |

These are design judgments and source observations, not measured performance comparisons. Manrope was researched from its official repository; there is no new runtime font download.

## Current source inventory

- `mobile/app/_layout.tsx` loads five Inter weights: 300, 400, 500, 600 and 700. Their selected local TTF files total **1,716,324 bytes** before build compression. This is not an APK/IPA-size estimate: the package entry point references additional weights, and actual Metro asset inclusion must be checked in a fresh export.
- The same root also loads four local DM Sans weights and the local Material Symbols icon subset. Source search found no current `DMSans_*` consumer outside the root loader and no current Inter 300 consumer outside the loader. This audit leaves those files/dependencies untouched; removal would be a separate measured cleanup.
- `fonts.serif`, `serifItalic` and `serifRegular` are compatibility aliases to Inter, rather than extra rendered typefaces. The installed Playfair package is not loaded by the current root.
- The root releases the splash screen on either font success or error. The exact visual fallback on a font-loading failure still needs device verification; a released splash is not proof that every font renders as intended.
- Native UI strings remain selectable/accessibility-labeled where the existing components provide those affordances. Course artwork is decorative and excluded from accessibility navigation; the course title and facts remain available in the actual card content.

## License artifacts

The installed Inter package distinguishes the **font license** from the Expo wrapper's **code license**. Both original files have been copied byte-for-byte, without rewriting their terms:

| Artifact | Original installed source | SHA-256 |
| --- | --- | --- |
| `mobile/assets/fonts/licenses/Inter-OFL-1.1.txt` | `node_modules/@expo-google-fonts/inter/LICENSE_FONT` | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` |
| `mobile/assets/fonts/licenses/Expo-Google-Fonts-MIT.txt` | `node_modules/@expo-google-fonts/inter/LICENSE` | `f81a99a72ec5e64e3f74fad0db3df27ab69ab0edd4878368f83379d3e4fc9313` |

The existing local DM Sans OFL and Material Symbols Apache 2.0 notices remain in `mobile/assets/fonts/DM-Sans-OFL.txt` and `Material-Symbols-LICENSE.txt`. No font license, author attribution or font binary was modified. Inter's installed Regular TTF also retains its copyright notice and OFL license name/URL in its font metadata. Release packaging should retain the notices and expose the project's third-party notices appropriately; placing a text file in source alone does not prove that a native build displays it.

## Hindi and long-text checks

A local `fontTools` cmap inspection confirmed that the installed Inter Regular TTF covers the tested English course labels but **does not contain the Devanagari characters in “हिन्दी में सीखें”**. Platform fallback must therefore be exercised on Android and iOS before claiming Hindi coverage. Manrope's official metadata does not list Devanagari either, so adding that family would not resolve this issue by itself.

The following are acceptance checks for the integrated app, not completed results from this read-only audit:

1. At narrow phone width and large text, test a long learner name, a long course title, mixed English/Hindi text, a large progress count and an error spanning several lines.
2. Verify the five bottom tabs, horizontal workspace tabs, login channel controls and primary buttons remain readable and reachable at the platform's larger text settings. Wrapping or scrolling is preferable to hiding the action.
3. Check login with the keyboard open, password masking, focus order, screen-reader labels and error announcement. Do not infer keyboard behavior from a screenshot taken with the keyboard closed.
4. Check loading, zero-content, permission-denied and network-failure states as well as success. Use short state copy; detailed course material belongs inside lessons rather than banners.
5. Inspect the actual custom course/banner artwork at phone size. Small decorative labels can remain secondary, but any essential course name/action must also be present as readable native text. `ResumeLearning` currently uses 8px eyebrow and 10px progress metadata; verify these visually rather than claiming that minimal copy makes them readable.

## Player checkpoint and background audit

Source reviewed: `mobile/src/YouTubePlayer.tsx`, `video-player.ts`, `course-navigation.ts`, `mobile/app/(student)/series/[course].tsx` and `backend/apps/learning/video_series.py`.

- The iframe restores an unfinished video to its server-saved watch position. Tracked series report while playing every **10 seconds**, on pause and at the end. Reports are serialized by the series screen, and the server applies its sequential unlock/watch-time rules. Tests currently cover resume, embed errors, skip guards and periodic messages.
- Navigation blur unmounts the embedded player. The host has **no explicit AppState background handler**, and the iframe has no visibility/pagehide final-checkpoint handler. A navigation/unmount or app suspension therefore has no guaranteed final checkpoint. The last accepted server report remains authoritative; abrupt exit can lose recent unsent watch time.
- There is no durable offline video-report queue. Network failures show a progress-save notice; they must not be described as completed/synchronized work. Long background playback without reports can also get ahead of the server's bounded wall-time allowance, so foreground/pause behavior needs a real device test.
- Lesson media embeds are untracked by default; their content progress remains the lesson's manual completion workflow. Direct HTTPS videos use Expo Video without an offline download/cache setting or explicit background lifecycle logic in the current wrapper.
- Recommended bounded follow-up: explicitly pause when the app becomes inactive, retain/report the latest valid foreground checkpoint on blur/background where possible, and preserve the server's watch/unlock guard. Do not promise exact final-position recovery after process termination. Test return-from-background, interrupted requests, manual episode changes, playback errors and logout during an outstanding report.

## Actual offline/provider boundary

YouTube's developer policy bars making YouTube audiovisual copies available offline and bars a background player that is not on the screen being viewed. Therefore the present feature boundary should remain **offline personal notes and permitted PDF resources**, not downloaded YouTube videos or background audio. [YouTube policies, audiovisual content and additional prohibitions](https://developers.google.com/youtube/terms/developer-policies)

The current PDF saver accepts public, unsigned HTTPS `.pdf` links, validates a PDF signature and enforces a 20 MB limit; the authored demo PDF is created locally. It rejects video URLs and signed-query links. Rights and delivery support would need review before adding downloads for a different direct-video provider. This audit does not infer offline permission from a video's being viewable online.

## Audit verification

- Inspected actual installed font package/version, loader, theme mappings, TTF metadata and character map.
- Compared source license bytes with the copied artifacts using SHA-256.
- Checked official Inter and Google Fonts Manrope sources and current YouTube policy on the review date.
- Read the actual native/iframe/server checkpoint paths and their existing tests; did not modify player code or run a device playback test.
- Added documentation/license artifacts only. No font, package, backend, account or production changes were made by this audit.
