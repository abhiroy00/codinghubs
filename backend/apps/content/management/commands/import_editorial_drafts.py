"""Stage the requested twenty-topic content pack; never publish or replace a live article."""
import json

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.content.editorial import editorial_draft_slug, load_editorial_pack
from apps.content.models import Blog, BlogCategory, SlugRedirect


class Command(BaseCommand):
    help = 'Preview the 20-topic editorial pack. --apply creates missing NEW articles as unpublished drafts only.'

    def add_arguments(self, parser):
        parser.add_argument('--apply', action='store_true')
        parser.add_argument('--include-revisions', action='store_true',
                            help='Create separate unpublished review copies for the two existing articles.')
        parser.add_argument('--slug', help='Limit import to one article in the fixed editorial pack.')

    def handle(self, *args, **options):
        try:
            rows = load_editorial_pack()
        except ValueError as error:
            raise CommandError(str(error)) from error
        if options['slug']:
            rows = [row for row in rows if row[0]['slug'] == options['slug']]
            if not rows:
                raise CommandError('Slug is not in the reviewed editorial pack.')
        for entry, content in rows:
            revision = entry['action'] == 'update_existing' and options['include_revisions']
            slug = editorial_draft_slug(entry) if revision else entry['slug']
            with transaction.atomic():
                existing = Blog.objects.filter(slug=slug).first()
                status = 'ready'
                if entry['action'] == 'update_existing' and not revision:
                    status = 'existing_requires_editorial_review'
                elif SlugRedirect.objects.filter(kind='blog', old_slug=slug).exists():
                    status = 'redirected_slug_preserved'
                elif existing:
                    status = 'already_imported' if existing.status == 'draft' and existing.content == content else 'existing_preserved'
                elif options['apply']:
                    category, _ = BlogCategory.objects.get_or_create(
                        name=entry['category'], defaults={'slug': slugify(entry['category'])},
                    )
                    fields = {key: entry[key] for key in (
                        'title', 'excerpt', 'seo_title', 'meta_description', 'focus_keyword',
                        'secondary_keywords', 'canonical_url', 'author_name', 'search_intent', 'faq',
                    )}
                    if revision:
                        fields['title'] += ' (Revised draft)'
                        fields['search_intent'] = f"Revised copy for /blog/{entry['slug']}. Compare with the existing article before publication."
                    _, created = Blog.objects.get_or_create(slug=slug, defaults={
                        **fields, 'content': content, 'category': category,
                        'og_title': entry['seo_title'], 'og_description': entry['meta_description'],
                        'status': 'draft', 'published_at': None,
                    })
                    status = 'draft_created' if created else 'existing_preserved'
                self.stdout.write(json.dumps({'slug': slug, 'status': status}))
