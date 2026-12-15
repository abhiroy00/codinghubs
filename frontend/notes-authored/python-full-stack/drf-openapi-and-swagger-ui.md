---
title: DRF OpenAPI and Swagger UI
description: An OpenAPI schema describes operations, payloads and responses for tools and API consumers. A frontend developer needs the exact validation response for an enrolment endpoint.
---
## The idea in one sentence

**An OpenAPI schema describes operations, payloads and responses for tools and API consumers.**

## A practical example

A frontend developer needs the exact validation response for an enrolment endpoint.

**Study focus** — API documentation: drf-spectacular / Swagger UI

View fragments assume configured DRF settings and the named serializers, models and imports.

```python
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
urlpatterns = [
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema")),
]
```

## How it works

Register drf-spectacular and configure its AutoSchema as the default schema class. The first route serves the specification and the second renders interactive documentation from it.

### A closer look

Treat schema changes like source changes. Compare the previous and proposed schemas for removed fields, newly required inputs and changed response types. Documentation examples should use fictional records and exclude credentials. A green schema-generation job proves the file can be generated, while contract tests establish whether the implementation actually matches it.

## Troubleshooting guide

| Topic | What you observe | What to check first |
| --- | --- | --- |
| **DRF OpenAPI and Swagger UI** | Swagger omits a custom response | Declare the operation's response serializer |
| [DRF Multipart Uploads](/notes/python-full-stack/drf-multipart-uploads/) | An uploaded file fails parsing | Let FormData supply the multipart boundary |
| [DRF Exception Handling](/notes/python-full-stack/drf-exception-handling/) | A custom error drops an important header | Preserve the framework response while adapting its body |

## Interview question

**Why can generated docs miss a response?**

Custom handlers may hide types from introspection. Declare request and response serializers explicitly where needed.

## Practice exercise

Compare a real test response with the generated schema. Document the error field and restrict private documentation appropriately.

### Check your solution

A valid example should match documented names and types. The schema should include the actual validation status and describe whether errors belong to fields or the whole request.

## Key takeaways

- Declare the operation's response serializer.
- An OpenAPI schema describes operations, payloads and responses for tools and API consumers.

## Module revision

From [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/)

**Why can POST still fail?**

Cookie credentials and CSRF checks have independent configuration. An allowed read origin grants no application permissions.

**Next:** [DRF Exception Handling](/notes/python-full-stack/drf-exception-handling/).
