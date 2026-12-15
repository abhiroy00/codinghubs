---
title: Web Security, OAuth and JWT
description: Compare sessions, JWT and OAuth for a Python web app. Review CSRF, CORS, file uploads, role checks and practical tests for private dashboards.
---
A recruiter signs in successfully and opens an employer dashboard. The application still needs to decide which vacancies the recruiter may edit. Authentication establishes identity. Authorization evaluates a particular action against a particular resource.

## Write the access policy before the view

| Actor | Read vacancy | Change vacancy | Read applications |
| --- | --- | --- | --- |
| Visitor | Published only | No | No |
| Student | Published only | No | Own submissions |
| Recruiter | Assigned company | Assigned company | Assigned vacancies |

Role-based access control (RBAC) answers the broad question of who can edit. A company membership check limits the rows. A recruiter belonging to two companies may have different permissions in each. Resolve that membership on the server for every relevant request.

```python
from django.contrib.auth.decorators import login_required
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_POST
from .models import Vacancy

@login_required
@require_POST
def close(request, pk):
    allowed = Vacancy.objects.filter(
        company__memberships__user=request.user,
        company__memberships__can_edit=True,
    ).distinct()
    vacancy = get_object_or_404(allowed, pk=pk)
    vacancy.is_open = False
    vacancy.save(update_fields=["is_open"])
    from django.http import HttpResponse
    return HttpResponse(status=204)
```

This example assumes one membership record per user and company, with CSRF middleware active. Both membership conditions share one filter so they apply to the same related row. Record sensitive changes in an audit trail with actor, object and outcome.

## Follow credentials through a login

Use Django's set_password and check_password rather than storing plaintext or inventing a hash. Password hashers such as Argon2 and bcrypt incorporate a salt and adjustable work. Use supported framework configurations and plan upgrades. Limit repeated failures and avoid revealing whether an account exists.

With database-backed sessions, the browser sends a session identifier cookie. Rotate session identity on login and invalidate it on logout. Secure restricts transmission to HTTPS, HttpOnly limits script access and SameSite helps control cross-site delivery.

A signed JWT has a header, payload and signature. Decoding readable claims proves nothing about authenticity. Verify the expected algorithm, signature, issuer, audience and expiry. Keep access tokens short-lived. Protect refresh tokens, rotate them and define how revocation works when a device is lost.

## Delegate sign-in correctly

In the OAuth 2.0 authorization code flow the browser returns a code to a registered callback. Use a maintained library with state validation and PKCE. Exchange the code through the approved flow. Use OpenID Connect identity verification where supported or the provider's documented account endpoint. Link Google or GitHub accounts by stable verified provider identifiers. Client credentials represent a service acting for itself.

## Separate browser protections

CORS tells browsers which origins may read cross-origin responses. Allow specific trusted origins. For cookie-authenticated changes verify CSRF tokens and keep GET free of mutations. Escape text in its output context to reduce XSS risk and apply a Content Security Policy as another layer. Use ORM queries or bound SQL parameters. Validate structured values and sanitise permitted rich HTML with an allowlist.

Serve HTTPS using a trusted TLS certificate such as Let's Encrypt. Check renewal before relying on HSTS. Restrict framing with X-Frame-Options or CSP frame-ancestors and use X-Content-Type-Options nosniff.

## Conduct a release review

Keep local .env files outside version control. python-decouple can read configuration. A managed service such as AWS Secrets Manager may incur charges. Restrict access and rotate exposed credentials. For uploads, enforce size limits, verify allowed formats, generate storage names and isolate files from executable code. Check access again on download.

Use pip-audit or Snyk to identify dependency advisories. Review the OWASP Top 10 alongside your own risks including broken access control, misconfiguration and missing logs. See [Django protections](https://docs.djangoproject.com/en/stable/topics/security/), [OWASP REST guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and the [upload checklist](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

**Assessment** Create two fictional companies and test with Django's CSRF-enforcing client. The assigned editor with a valid token should receive 204. A different company's editor with a valid token should receive 404. A missing CSRF token should give 403. Verify the database stays unchanged on both denied requests.

## Lessons in this module

1. [Authentication and Authorization](/notes/python-full-stack/authentication-and-authorization/)
2. [Password Hashing in Django](/notes/python-full-stack/password-hashing-in-django/)
3. [Session Cookies and Logout](/notes/python-full-stack/session-cookies-and-logout/)
4. [JWT Claims and Signatures](/notes/python-full-stack/jwt-claims-and-signatures/)
5. [Access and Refresh Tokens](/notes/python-full-stack/access-and-refresh-tokens/)
6. [OAuth Authorization Flows](/notes/python-full-stack/oauth-authorization-flows/)
7. [Google and GitHub Sign In](/notes/python-full-stack/google-and-github-sign-in/)
8. [Role Based Access Control](/notes/python-full-stack/role-based-access-control/)
9. [HTTPS and TLS Certificates](/notes/python-full-stack/https-and-tls-certificates/)
10. [Same Origin Policy and CORS](/notes/python-full-stack/same-origin-policy-and-cors/)
11. [CSRF Protection in Django](/notes/python-full-stack/csrf-protection-in-django/)
12. [SQL Parameters and Safe Queries](/notes/python-full-stack/sql-parameters-and-safe-queries/)
13. [XSS Prevention and Output Encoding](/notes/python-full-stack/xss-prevention-and-output-encoding/)
14. [Environment Secrets in Python](/notes/python-full-stack/environment-secrets-in-python/)
15. [Validation and Sanitization](/notes/python-full-stack/validation-and-sanitization/)
16. [Login Rate Limiting](/notes/python-full-stack/login-rate-limiting/)
17. [Secure Upload Handling](/notes/python-full-stack/secure-upload-handling/)
18. [Python Dependency Audits](/notes/python-full-stack/python-dependency-audits/)
19. [OWASP Top 10 Web Risk Review](/notes/python-full-stack/owasp-top-10-web-risk-review/)
20. [Browser Security Headers](/notes/python-full-stack/browser-security-headers/)

**Next:** [Authentication and Authorization](/notes/python-full-stack/authentication-and-authorization/).
