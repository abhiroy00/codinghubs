from io import StringIO

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from .models import Blog, BlogCategory, SlugRedirect


class EditorialDraftImportTests(TestCase):
    def run_import(self, **options):
        output = StringIO()
        call_command('import_editorial_drafts', stdout=output, **options)
        return output.getvalue()

    def test_preview_does_not_create_articles_or_categories(self):
        before = (Blog.objects.count(), BlogCategory.objects.count())
        result = self.run_import()
        self.assertEqual((Blog.objects.count(), BlogCategory.objects.count()), before)
        self.assertEqual(result.count('"status": "ready"'), 18)
        self.assertEqual(result.count('existing_requires_editorial_review'), 2)

    def test_import_creates_unpublished_drafts_and_is_repeatable(self):
        self.assertEqual(self.run_import(apply=True).count('draft_created'), 18)
        self.assertEqual(Blog.objects.count(), 18)
        self.assertFalse(Blog.objects.exclude(status='draft').exists())
        self.assertFalse(Blog.objects.filter(published_at__isnull=False).exists())
        self.assertFalse(Blog.objects.public().exists())
        self.assertEqual(self.run_import(apply=True).count('already_imported'), 18)
        self.assertEqual(Blog.objects.count(), 18)
        post = Blog.objects.get(slug='what-is-a-vector-database')
        self.assertEqual(post.focus_keyword, 'vector database')
        self.assertIn('pinecone vs chroma', post.secondary_keywords)
        self.assertEqual(post.canonical_url, 'https://codinghubs.in/blog/what-is-a-vector-database')
        self.assertEqual(len(post.faq), 3)

    def test_existing_editorial_work_and_counters_are_preserved(self):
        for slug in ['java-full-stack-developer-roadmap', 'developer-resume-for-freshers', 'what-is-a-vector-database']:
            Blog.objects.create(slug=slug, title='Editor title', content='<p>Editor copy.</p>',
                                status='published', published_at=timezone.now(), view_count=12)
        result = self.run_import(apply=True)
        self.assertEqual(result.count('existing_requires_editorial_review'), 2)
        self.assertIn('existing_preserved', result)
        for post in Blog.objects.filter(title='Editor title'):
            self.assertEqual((post.content, post.status, post.view_count), ('<p>Editor copy.</p>', 'published', 12))

    def test_redirected_slugs_are_not_recreated(self):
        SlugRedirect.objects.create(kind='blog', old_slug='what-is-a-vector-database', new_slug='existing-guide')
        result = self.run_import(apply=True, slug='what-is-a-vector-database')
        self.assertIn('redirected_slug_preserved', result)
        self.assertFalse(Blog.objects.filter(slug='what-is-a-vector-database').exists())
