# Coding Hub Learn student web portal

Open `/lms/` to sign in, see enrolled courses, browse the catalog, open issued certificates, and update the name on the account. Existing dashboard and checkout-completion screens link to My Learning. Learners use the same account and progress as the public academy.

For a pilot, publish and map a reviewed academy course, then confirm a test enrollment. Choose **Resume lesson** from My Learning. The existing academy player presents the curriculum, resources, quiz, assignment workspace and notes while retaining the LMS route. Finish the lesson parts and pass the quiz, then return to My Learning to confirm the checkpoint. Assignment evidence and grading remain in the existing reviewed workflow.

Use a **Video** section in the learning editor for a direct HTTPS media URL, a transcript and optional HTTPS captions. The native player requests the media when used and falls back to the transcript on playback failure. Serve paid-course media from a delivery provider with appropriate URL-level access controls. If captions are hosted separately, the media and captions need compatible cross-origin headers. The portal can view certificates already issued by interview-prep. Academy certificate issuance follows the assessment and certificate phase.

The same application build serves the website and this portal. Nginx serves the SPA shell for LMS links, with noindex metadata. No separate Node service is required. Staff or production rollout still needs a reviewed pilot course, configured media sources and staging verification.
