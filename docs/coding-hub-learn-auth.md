# Coding Hub Learn authentication and roles

## Sessions

The student website and LMS share the site's persistent browser session. Native clients use the same login and registration APIs and receive a JWT pair when they omit the persistent-browser option. They must replace both tokens after refresh and can revoke the current refresh token with `POST /api/auth/logout/` using `{"refresh":"…"}`. Outstanding access tokens expire after their configured lifetime.

Admins, instructors, mentors and placement officers sign in once on the admin panel with an email address or username (`POST /api/admin/login/`). The response and `GET /api/lms/v1/workspace/` list the account's panel roles. The workspace stores a separate JWT pair and revokes it at `/api/lms/v1/workspace/logout/`. This endpoint leaves the site's browser session alone. Apply the SimpleJWT blacklist migrations before routing traffic to the new release. Use Django's `flushexpiredtokens` management command periodically to remove expired token records.

## Roles and profiles

`GET /api/auth/profile/` returns the signed-in account profile and roles calculated from current database flags and group membership. Standard accounts carry the student role. Authorized Django administrators can create the `Educators` group and assign accounts. Existing staff and superuser flags produce `staff` and `administrator` roles. Educator membership grants no staff access. Existing protected staff endpoints continue to enforce server-side permissions. Batch and roster scoping follows when hybrid batch records exist.

## Password recovery and contact verification

The student login screen links to `/forgot-password`. Requests return the same message whether or not an eligible account was found. The reset link from the configured `SITE_URL` opens `/reset-password`. Confirmation validates the new password and the time-limited, single-use token. A successful reset revokes browser sessions and refresh tokens. Configure and test mail delivery in staging before using production recovery.

For enrollment contact verification, use expiring single-use email confirmation tied to the signed-in account and pending address, and rate-limited phone OTP tied to the pending number. Invalidate verification when the contact changes, and expose verification state separately from contact text. Preserve existing login while contacts are enrolled into the verification flow. Email and phone contact verification are currently design only. Phone delivery depends on an approved provider and budget.
