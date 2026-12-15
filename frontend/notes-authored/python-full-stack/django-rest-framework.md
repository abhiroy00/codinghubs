---
title: Django REST Framework APIs
description: Build an owner-scoped DRF API with serializers, viewsets and pagination. Test access rules, error responses and asynchronous publication events.
---
A mobile app needs a list of the signed-in writer's drafts. An editor needs to update a single title without resending the body. Model stories as resources and agree on what each operation means before building views.

## Define the HTTP contract

| Request | Success | Meaning |
| --- | --- | --- |
| GET /api/v1/stories/ | 200 | List this writer's stories |
| POST /api/v1/stories/ | 201 | Create a draft |
| PUT /api/v1/stories/7/ | 200 | Supply the full editable representation |
| PATCH /api/v1/stories/7/ | 200 | Change supplied fields |
| DELETE /api/v1/stories/7/ | 204 | Remove the resource |

Repeated GET requests should be safe. Repeating a DELETE can return 404 after the first removal and still leave the same final state. A creation retry needs an explicit deduplication policy.

## Implement the writer's collection

Install djangorestframework, register rest_framework and configure DEFAULT_AUTHENTICATION_CLASSES in REST_FRAMEWORK. Reuse the Story model from the [Django CMS guide](/notes/python-full-stack/django-models-views-templates/).

```python
from rest_framework import serializers, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.routers import SimpleRouter
from stories.models import Story

class StorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Story
        fields = ["id", "title", "body", "published"]
        read_only_fields = ["published"]

class StoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = StorySerializer

    def get_queryset(self):
        return Story.objects.filter(author=self.request.user).order_by("-id")

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

router = SimpleRouter()
router.register("stories", StoryViewSet, basename="story")
urlpatterns = router.urls
```

Mount these URLs under api/v1/. Suppose A owns story 7 and B requests it. The lookup runs within B's queryset, so 7 is absent. A client cannot set author through these fields. Publication needs a separate permissioned operation. If published content requires review after edits, create a revision instead of exposing direct updates to live text.

## Pick the smallest useful abstraction

A plain Serializer validates a custom payload. ModelSerializer derives fields from a model and SerializerMethodField computes output. For writable nested tags define how omitted tags differ from an empty list. Validate ownership before saving related changes in one transaction.

APIView provides method handlers. ListCreateAPIView and RetrieveUpdateDestroyAPIView split collection and detail concerns. ModelViewSet bundles the common actions. SimpleRouter maps them to URLs and DefaultRouter also provides an API root.

## Control access and response size

Session authentication fits a browser with CSRF protection. TokenAuthentication looks up a token and SimpleJWT validates signed tokens. IsAuthenticated checks identity. IsAdminUser checks staff status. A custom object permission can check membership while the queryset still restricts lists. Apply throttles for fair use and separate infrastructure limits for overload.

Use DjangoFilterBackend for exact fields, SearchFilter for text and an ordering allowlist. LimitOffsetPagination supports page jumps but changes between requests may shift rows. CursorPagination with a stable indexed ID helps a busy feed. Version incompatible changes and document multipart uploads, validation errors and examples through drf-spectacular and Swagger UI.

## Verify the API as a client

Use APIClient in APITestCase to create a draft as A, list as B and try a PATCH as B. Expect no leaked rows and a 404. Send a blank title as A and expect 400 with a field error. A custom exception handler can add a stable error code without exposing a traceback.

**Extension** Allow the exact React origin through CORS. After a publication transaction commits, send a Celery task via a Redis broker. Deduplicate by revision ID. Django Channels can notify authorised WebSocket subscribers. On reconnect, fetch the current story so a missed event cannot leave the reader permanently stale.

## Lessons in this module

1. [REST Methods and Status Codes](/notes/python-full-stack/rest-methods-and-status-codes/)
2. [Installing DRF and Authentication](/notes/python-full-stack/installing-drf-and-authentication/)
3. [DRF Serializers and Validation](/notes/python-full-stack/drf-serializers-and-validation/)
4. [Writable Nested Serializers](/notes/python-full-stack/writable-nested-serializers/)
5. [DRF APIView Handlers](/notes/python-full-stack/drf-apiview-handlers/)
6. [DRF ViewSets and Routers](/notes/python-full-stack/drf-viewsets-and-routers/)
7. [DRF Generic Views](/notes/python-full-stack/drf-generic-views/)
8. [DRF Sessions, Tokens and JWT](/notes/python-full-stack/drf-sessions-tokens-and-jwt/)
9. [DRF Object Permissions](/notes/python-full-stack/drf-object-permissions/)
10. [DRF Throttling and Rate Limits](/notes/python-full-stack/drf-throttling-and-rate-limits/)
11. [DRF Filtering and Search](/notes/python-full-stack/drf-filtering-and-search/)
12. [DRF Pagination Strategies](/notes/python-full-stack/drf-pagination-strategies/)
13. [REST API Versioning](/notes/python-full-stack/rest-api-versioning/)
14. [DRF Multipart Uploads](/notes/python-full-stack/drf-multipart-uploads/)
15. [DRF OpenAPI and Swagger UI](/notes/python-full-stack/drf-openapi-and-swagger-ui/)
16. [DRF Exception Handling](/notes/python-full-stack/drf-exception-handling/)
17. [DRF APIClient Testing](/notes/python-full-stack/drf-apiclient-testing/)
18. [Django CORS Configuration](/notes/python-full-stack/django-cors-configuration/)
19. [Django Channels WebSockets](/notes/python-full-stack/django-channels-websockets/)
20. [Celery Jobs and Redis](/notes/python-full-stack/celery-jobs-and-redis/)

**Next:** [REST Methods and Status Codes](/notes/python-full-stack/rest-methods-and-status-codes/).
