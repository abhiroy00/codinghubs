# Coding Hub Learn authentication and roles

## Sessions

The existing registration, login and `/api/auth/me/` contracts remain the same. Clients must store both tokens returned by each refresh. PostgreSQL serializes rotations using the account row so a refresh token can only rotate once. Send the current refresh token to `POST /api/auth/logout/` as `{"refresh":"…"}`. A repeat request with the same token returns 204. Clients clear their stored credentials even if the network request fails. Logout revokes the current refresh token. An already issued access token can remain valid for its configured 30-minute lifetime.

Both browser apps store the rotated pair. Browsers with Web Locks coordinate refresh and logout across same-origin tabs. Existing JWTs issued before the password-revocation claim was enabled require a fresh sign-in after deployment. Apply the SimpleJWT blacklist migrations before routing traffic to the new release. Use Django's `flushexpiredtokens` management command periodically to remove expired token records.

## Roles and profiles

`GET /api/auth/profile/` returns the signed-in account profile and roles calculated from current database flags and group membership. Standard accounts carry the student role. Authorized Django administrators can create the `Educators` group and assign accounts. Existing staff and superuser flags produce `staff` and `administrator` roles. Educator membership grants no staff access. Existing protected staff endpoints continue to enforce server-side permissions. Batch and roster scoping follows when hybrid batch records exist.

## Password recovery and contact verification

The student login screen links to `/password-reset`. Requests return the same message whether or not an eligible account was found. A reset email uses the configured `SITE_URL`; its token is in the URL fragment and is submitted in the request body. Confirmation uses Django's password validators and time-limited, single-use reset token. Changing the password invalidates old access and refresh tokens. Configure working SMTP and test delivery on staging before enabling public recovery in production. The development console email backend writes email to the local process output.

For enrollment contact verification, use expiring single-use email confirmation tied to the signed-in account and pending address, and rate-limited phone OTP tied to the pending number. Invalidate verification when the contact changes, and expose verification state separately from contact text. Preserve existing login while contacts are enrolled into the verification flow. Email and phone contact verification are currently design only. Phone delivery depends on an approved provider and budget.
