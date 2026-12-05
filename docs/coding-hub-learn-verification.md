# Coding Hub Learn testing, security and performance

The release workflow uses PostgreSQL for the Django suite, builds the public site and staff app, and runs browser regressions. The mobile release gate installs from the lockfile, type-checks, and exports Android and iOS bundles. AWS OIDC permission is scoped to the deploy job.

The browser regression covers an unresolved course checkout and refresh after capture at a mobile viewport. It uses local API and gateway fixtures. The browser performance suite checks first-paint styles, responsive images, layout stability and hydration against the production web build.

The dependency review updated React Router in the web and staff apps and moved the frontend DOMPurify override to the patched 3.5 line. Runtime npm audits for these two apps are clear. The native audit still reports moderate findings in the Expo fingerprint dependency chain. Track a compatible Expo update before store release.

The class-notification worker skips delivery queries when both transports are disabled and still writes inbox notices. If a device moves to a different account, its previous owner's invalid-device receipt is marked checked without deleting the new registration.

Before production rollout, run the PostgreSQL workflow and rehearse additive migrations against staging data. Verify native sign-in and PDF downloads on real devices, plus Razorpay test-mode capture, configured email and Expo delivery, and external AI generation when enabled. Local SQLite results and fixture-based browser checks do not cover those services. The local Django deployment check uses sample configuration and reports console mail and Django HSTS warnings. Confirm TLS policy at the production gateway and verify the intended mail backend in staging.
