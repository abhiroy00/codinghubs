# Coding Hub Learn design system

The [component preview](../lms/design/index.html) uses [web tokens](../lms/design/tokens.css) and [component styles](../lms/design/components.css). The preview uses sample lessons. It runs as a static page and makes no API calls.

## Foundations and responsive layout

Use the brand navy for primary actions, blue for links and focus, and yellow for selected accents paired with dark text. Use white surfaces on the light blue-gray canvas. Component states use a visible label alongside color. Keep the system font stack to avoid a font download. Use 16px body text with 1.55 line height, 14px secondary metadata, 20–24px section headings and 28–36px page headings. Use a monospace stack for code.

| Width | Student web and staff layout |
| --- | --- |
| Under 600px | One column with 16px gutters. Course outline and staff filters open on demand. Staff records stack with labels and actions. |
| 600–959px | Two-column cards where space permits, 24px gutters. Lesson outline remains collapsible. |
| 960px and above | Persistent navigation and a 280px lesson outline when useful. Main content uses up to 1280px overall and readable lesson prose uses up to 72 characters per line. |

Apply the same palette and spacing values as native tokens in Expo, using platform system type and Dynamic Type or font scaling. Use safe-area insets, a labeled bottom tab bar, device back navigation and keyboard-aware forms. Preserve the selected tab when following a deep link into a lesson. Offer 48px or the native equivalent as the default interactive target. Support visible keyboard focus, zoom, screen readers and reduced motion. Announce save and submit results without moving focus unless corrective action is needed.

## Screen inventory

| Screen | Layout and primary action | States to implement |
| --- | --- | --- |
| Student dashboard and My Learning | Resume card first, followed by enrolled courses and clearly labeled progress. Link back to the public catalog. | Loading, no enrollments, ready to start, resume available, materials pending, retry |
| Course player | Curriculum outline beside lesson content on desktop. Outline disclosure on smaller screens. Put media or text first, then resources and previous/next actions. | Locked, preview, ready, saving, saved, stale lesson, media failure with transcript |
| Assignment | Prompt and rubric above submission form. Show submission history and feedback under the form or in a companion panel on wide screens. | Draft, validation error, uploading, submitted, changes requested, reviewed |
| Admin dashboard | Navigation groups for People, Learning and Operations. Main view prioritizes pending work, then filters and sortable records. | Loading, permission denied, empty queue, filtered empty results, success, failure |
| Educator dashboard | Assigned batch switcher, upcoming sessions and review queue. Open roster or attendance from the batch or session. | No assignment, no upcoming sessions, reviews pending, attendance saved, access revoked |
| Mobile onboarding | First screen offers sign in or create account. Resume the intended screen after login. Ask for notifications when the learner enables reminders. | Signed out, invalid credentials, signed in, session expired, permission denied |
| Mobile navigation | Home, My Learning and Profile tabs. Open catalog from Home and keep lessons in the My Learning stack. Add notifications when enabled. | Offline, deep link to unavailable content, session expiry, tab restoration |
| AI Mentor | Open from the current lesson. Show lesson context, message history, source links, and message composer. Use a full screen on mobile. | Sending, answer with sources, insufficient course evidence, quota reached, retry |

## Component library

| Component | Contract and reuse |
| --- | --- |
| Action and link | Use buttons for mutations and links for navigation. Keep one primary action per section. Show a distinct pending state and prevent duplicate submissions. |
| Panel and responsive grid | Preview classes `ld-panel` and `ld-grid` handle grouping and card sizing. Use real headings and stable card order. |
| Course card and progress | Compose a panel, native progress indicator, textual numerator and denominator, and a Start or Resume action. Use academy progress results as the source. |
| Field and status | The preview includes a labeled input and status variants. Associate errors and hints with their fields. Use inline status for recovery and reserve alerts for urgent failures. |
| Lesson outline | The preview uses native disclosure. Reuse the academy's ordered curriculum and published states when binding to the API. |
| Staff record list and filters | Reuse existing admin patterns. Keep filter labels available at narrow widths and confirm sensitive operations with the affected record visible. |
| Assignment and mentor | Compose forms, status messages and review or source links from shared primitives. Bind assignment states to the review workflow and mentor answers to approved course material. |

## Implementation order and acceptance

1. Apply tokens to the LMS shell and build My Learning from the Phase 1 API contract.
2. Reuse academy lesson and assessment presentation. Add the course outline, progress, notes and unavailable states with entitlement checks enforced by Django.
3. Apply the same primitives to staff and educator views as assigned-batch permissions become available.
4. Implement native equivalents with Expo Router and build onboarding, tabs and lesson deep links. Add the AI Mentor surface alongside its backend phase.

Check keyboard navigation, visible focus, heading structure and labels. At 320px, 768px and 1280px check for horizontal overflow, clipped text and usable controls. Test loading, empty and failed actions independently. Verify screen-reader announcements and device text scaling when the apps are wired. The preview demonstrates the student primitives. The remaining screens have implementation specifications in the inventory.
