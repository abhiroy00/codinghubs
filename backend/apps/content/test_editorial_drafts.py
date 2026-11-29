from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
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

    def test_include_revisions_stages_all_twenty_without_changing_live_originals(self):
        originals = []
        for slug in ['java-full-stack-developer-roadmap', 'developer-resume-for-freshers']:
            originals.append(Blog.objects.create(slug=slug, title='Live original', content='<p>Live editorial copy.</p>',
                                                 status='published', published_at=timezone.now(), view_count=14))
        result = self.run_import(apply=True, include_revisions=True)
        self.assertEqual(result.count('draft_created'), 20)
        self.assertEqual(Blog.objects.filter(status='draft').count(), 20)
        self.assertEqual(Blog.objects.public().count(), 2)
        for original in originals:
            original.refresh_from_db()
            self.assertEqual((original.content, original.status, original.view_count), ('<p>Live editorial copy.</p>', 'published', 14))
            revision = Blog.objects.get(slug=original.slug + '-editorial-draft-20261129')
            self.assertEqual(revision.canonical_url, 'https://codinghubs.in/blog/' + original.slug)
            self.assertIn('Revised draft', revision.title)
            self.assertIsNone(revision.published_at)
        self.assertEqual(self.run_import(apply=True, include_revisions=True).count('already_imported'), 20)
        self.assertEqual(Blog.objects.count(), 22)

    def test_include_revisions_preview_is_read_only(self):
        result = self.run_import(include_revisions=True)
        self.assertEqual(result.count('"status": "ready"'), 20)
        self.assertFalse(Blog.objects.exists())

    def test_edited_revision_is_preserved_on_reimport(self):
        self.run_import(apply=True, include_revisions=True)
        revision = Blog.objects.get(slug='developer-resume-for-freshers-editorial-draft-20261129')
        revision.content = '<p>New draft work by the editor.</p>'
        revision.save()
        self.assertIn('existing_preserved', self.run_import(apply=True, include_revisions=True))
        revision.refresh_from_db()
        self.assertEqual(revision.content, '<p>New draft work by the editor.</p>')

    def make_staff(self):
        user = get_user_model()
        return user.objects.create(**{user.USERNAME_FIELD: 'editorial-check@example.com'}, is_staff=True, is_active=True)

    def test_all_twenty_are_visible_through_the_staff_blog_api(self):
        self.make_staff()
        self.run_import(apply=True, include_revisions=True)
        output = StringIO()
        call_command('verify_editorial_drafts', stdout=output)
        self.assertIn('"visible": 20, "expected": 20', output.getvalue())
        self.assertEqual(output.getvalue().count('"status": "draft"'), 20)
        self.assertFalse(Blog.objects.public().exists())

    def test_admin_verification_detects_a_missing_entry(self):
        self.make_staff()
        self.run_import(apply=True, include_revisions=True)
        Blog.objects.filter(slug='what-is-a-vector-database').delete()
        with self.assertRaisesMessage(CommandError, 'missing from the admin blog list'):
            call_command('verify_editorial_drafts', stdout=StringIO())

    def test_admin_verification_requires_an_existing_staff_account(self):
        with self.assertRaisesMessage(CommandError, 'existing active staff account'):
            call_command('verify_editorial_drafts', stdout=StringIO())
