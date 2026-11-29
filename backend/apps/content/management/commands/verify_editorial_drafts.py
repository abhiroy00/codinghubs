"""Read back all twenty editorial entries through the staff blog-list API."""
import json
from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.content.editorial import editorial_draft_slug, load_editorial_pack
from apps.content.views import AdminBlogList


class Command(BaseCommand):
    help = 'Read-only verification that all twenty editorial entries appear in the authenticated admin blog list.'

    def handle(self, *args, **options):
        staff = get_user_model().objects.filter(is_staff=True, is_active=True).order_by('pk').first()
        if staff is None:
            raise CommandError('An existing active staff account is required to verify the admin list.')
        factory = APIRequestFactory()
        rows = []
        host = urlsplit(settings.SITE_URL).netloc
        for entry, _ in load_editorial_pack():
            slug = editorial_draft_slug(entry)
            request = factory.get('/api/admin/blogs/', {'q': slug, 'page_size': 100}, HTTP_HOST=host)
            force_authenticate(request, user=staff)
            response = AdminBlogList.as_view()(request)
            if response.status_code != 200:
                raise CommandError(f'Admin blog list returned {response.status_code} for {slug}.')
            post = next((row for row in response.data['results'] if row['slug'] == slug), None)
            if post is None or not post['content'].strip():
                raise CommandError(f'Editorial article is missing from the admin blog list: {slug}.')
            rows.append({'id': post['id'], 'slug': slug, 'status': post['status']})
        self.stdout.write('Editorial admin verification: ' + json.dumps({'visible': len(rows), 'expected': 20, 'blogs': rows}))
