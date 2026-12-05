import logging
from pathlib import Path

from django.db import DatabaseError, connection
from django.http import FileResponse, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe

logger = logging.getLogger(__name__)
SCHEMA_PATH = Path(__file__).with_name('openapi.json')


@require_safe
@never_cache
def readiness(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
    except DatabaseError:
        logger.warning('Database readiness check failed')
        return JsonResponse({'status': 'unavailable'}, status=503)
    return JsonResponse({'status': 'ready'})


@require_safe
def schema(request):
    return FileResponse(SCHEMA_PATH.open('rb'), content_type='application/json')
