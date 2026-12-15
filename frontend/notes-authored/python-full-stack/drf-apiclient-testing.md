---
title: DRF APIClient Testing
description: API tests check both an HTTP representation and the resulting database state. An author submits an empty draft title and should receive a field error.
---
## The idea in one sentence

**API tests check both an HTTP representation and the resulting database state.**

## A practical example

An author submits an empty draft title and should receive a field error.

**Study focus** — Testing APIs: APIClient, APITestCase

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class DraftTests(APITestCase):
    def test_empty(self):
        self.client.force_authenticate(user=make_author())
        before = Draft.objects.count()
        response = self.client.post("/api/drafts/", {"title":""}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Draft.objects.count(), before)
```

## How it works

Assume a draft factory environment and serializer that disallows blank titles. APITestCase provides APIClient. Comparing row counts catches an error response sent after a partial write.

### A closer look

Use one test client per identity when a flow depends on cookies or persistent authentication settings. Reusing a forced identity can make an anonymous access test pass for the wrong reason. For permissions, assert the status and inspect both the returned fields and resulting database rows. A failed response alone cannot rule out a partial write.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF APIClient Testing** | An anonymous test acts authenticated | Start with a fresh unauthenticated test client |
| [DRF Exception Handling](/notes/python-full-stack/drf-exception-handling/) | A custom error drops an important header | Preserve the framework response while adapting its body |
| [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/) | A preflight succeeds but a write fails | Inspect credentials, CSRF and endpoint permission |

## Interview question

**What does force_authenticate omit?**

It bypasses the credential verification path. Test actual session or token handling separately.

## Practice exercise

Add a successful request and verify returned ID, database ownership and visibility from another signed-in account.

### Check your solution

An accepted draft should have a persistent ID matching the response. Its owner must be the authenticated author. A different account's list must exclude it.

## Key takeaways

- Start with a fresh unauthenticated test client.
- API tests check both an HTTP representation and the resulting database state.

## Module revision

From [Celery Jobs and Redis](/notes/python-full-stack/celery-jobs-and-redis/)

**Can publication still fail after commit?**

Yes. A durable outbox or reconciliation process can recover committed jobs missing a queue message.

**Next:** [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/).
