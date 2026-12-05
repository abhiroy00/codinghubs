from contextlib import contextmanager
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from .management.commands.ensure_admin import Command


@contextmanager
def bootstrap_environment(password):
    with patch.dict('os.environ', {'ADMIN_EMAIL': 'owner@example.com', 'ADMIN_PASSWORD': password}):
        yield


class AdminBootstrapPasswordTests(TestCase):
    def run_command(self, **options):
        output = StringIO()
        call_command(Command(), stdout=output, **options)
        return output.getvalue()

    def test_deployment_preserves_a_password_changed_by_the_owner(self):
        with bootstrap_environment('Initial-bootstrap-pass-1'):
            self.run_command()
            owner = get_user_model().objects.get(email='owner@example.com')
            owner.set_password('Owner-selected-password-2')
            owner.save(update_fields=['password'])
            self.run_command()
        owner.refresh_from_db()
        self.assertTrue(owner.check_password('Owner-selected-password-2'))
        self.assertFalse(owner.check_password('Initial-bootstrap-pass-1'))

    def test_explicit_reset_flag_uses_the_configured_password(self):
        self.run_command(email='owner@example.com', password='First-password-1')
        with bootstrap_environment('Explicit-reset-password-2'):
            self.run_command(reset_password=True)
        owner = get_user_model().objects.get(email='owner@example.com')
        self.assertTrue(owner.check_password('Explicit-reset-password-2'))

    def test_explicit_password_argument_remains_an_intentional_update(self):
        self.run_command(email='owner@example.com', password='First-password-1')
        self.run_command(email='owner@example.com', password='Second-password-2')
        self.assertEqual(get_user_model().objects.count(), 1)
        self.assertTrue(get_user_model().objects.get().check_password('Second-password-2'))
