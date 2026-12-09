# Compact class Home — 9 December 2026

The founder changed the earlier no-banner preference: make Home attractive with less text and a class banner that opens video. This update supersedes the no-banner decision in earlier audit notes.

Home now contains a short greeting/search, one compact navy/yellow class banner, a small resume row, Practice/Projects/Downloads shortcuts and up to three concise course rows. Weekly statistics, category chips, large course artwork and duplicate resource/certificate links were removed from Home; those destinations remain elsewhere in the app.

Real accounts feature the first accessible published video course, preferring a ready enrollment. Courses explicitly marked inaccessible, enrollment-required without access, and courses without videos are excluded. Tapping opens the existing native series screen, which selects the next unlocked unfinished video and rechecks server access. The class card stays hidden when there is no playable course. No server publication rules changed.

The requested development demo has no LMS video data, so its card opens `/sample-class`, guarded by both development demo mode and the demo account. It embeds the public [Python beginners tutorial by freeCodeCamp.org](https://www.youtube.com/watch?v=rfscVS0vtbw), attributed on the player screen. This is a third-party sample, not a Coding Hub lesson, and does not write LMS progress or grant certificates. The existing YouTube player handles provider failures with retry and an external player fallback. Internet access and provider availability are required; opening the player is not a guarantee that the provider permits autoplay.

The banner uses the previously sourced Markus Spiske code-workspace photograph as a decorative background, with native title/action text. Provenance is in [the photo manifest](design/mobile-photo-assets.json). No new image generation or image download was needed. Admin promotional banner records remain separate from this course-driven class card.

Changes: Home screen, `HomeClassBanner.tsx`, `home-class.ts`, the guarded sample-class screen and stack registration. Three focused selection tests cover enrollment priority, inaccessible/empty courses and unavailable enrollments.

Verification: mobile TypeScript passed; all 63 mobile tests passed; Android and iOS Expo exports passed; admin build passed; whitespace checks passed. The connected Android preview disconnected during reload, so the final visual appearance and tap-to-play behavior could not be confirmed on the phone in this pass. Metro remains available at `exp://192.168.1.4:8081`. These are bundle checks, not signed APK/IPA builds or a provider playback certification.
