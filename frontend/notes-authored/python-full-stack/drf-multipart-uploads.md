---
title: DRF Multipart Uploads
description: Multipart parsing lets one request carry ordinary fields and binary file parts. A student submits an assignment with a caption and a PDF.
---
## The idea in one sentence

**Multipart parsing lets one request carry ordinary fields and binary file parts.**

## A practical example

A student submits an assignment with a caption and a PDF.

**Study focus** — File uploads via API (multipart)

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
class SubmissionCreate(CreateAPIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    serializer_class = SubmissionSerializer
    def perform_create(self, serializer):
        serializer.save(student=self.request.user)
```

## How it works

A browser sending FormData supplies the multipart boundary. The serializer receives the file and fields. Validate size, type, course eligibility and deadline before storing a private upload.

### A closer look

An upload can reach storage before a later database validation failure. Assign a temporary object identifier, record ownership and promote the object only after the submission is accepted. Remove abandoned temporary files through a bounded cleanup process. A retry should reuse a submission identifier or check whether the first request completed.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF Multipart Uploads** | An uploaded file fails parsing | Let FormData supply the multipart boundary |
| [REST API Versioning](/notes/python-full-stack/rest-api-versioning/) | An older client loses its display name | Maintain a compatibility representation during migration |
| [DRF OpenAPI and Swagger UI](/notes/python-full-stack/drf-openapi-and-swagger-ui/) | Swagger omits a custom response | Declare the operation's response serializer |

## Interview question

**Why avoid manually setting the browser Content-Type?**

A missing boundary can make valid parts impossible to parse.

## Practice exercise

Use APIClient with multipart format. Test a missing attachment, an oversized sample and a valid file for an assigned course.

### Check your solution

The valid request must associate the file with the authenticated learner. Both invalid cases should return a useful error without creating a completed submission.

## Key takeaways

- Let FormData supply the multipart boundary.
- Multipart parsing lets one request carry ordinary fields and binary file parts.

## Module revision

From [DRF APIClient Testing](/notes/python-full-stack/drf-apiclient-testing/)

**What does force_authenticate omit?**

It bypasses the credential verification path. Test actual session or token handling separately.

**Next:** [DRF OpenAPI and Swagger UI](/notes/python-full-stack/drf-openapi-and-swagger-ui/).
