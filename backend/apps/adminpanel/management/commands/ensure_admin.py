import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        'Bootstrap the configured admin-panel superuser. Existing passwords are preserved on deploy; '
        'use --password or --reset-password for an intentional password update.'
    )

    def add_arguments(self, parser):
        parser.add_argument('--email')
        parser.add_argument('--password')
        parser.add_argument('--reset-password', action='store_true',
                            help='Explicitly replace an existing admin password using ADMIN_PASSWORD.')

    def handle(self, *args, **options):
        email = (options['email'] or os.environ.get('ADMIN_EMAIL', '')).strip().lower()
        password = options['password'] or os.environ.get('ADMIN_PASSWORD', '')
        if not email or not password:
            self.stdout.write('ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping admin user.')
            return

        User = get_user_model()
        user = User.objects.filter(email__iexact=email).first() or User.objects.filter(username=email).first()
        created = user is None
        if created:
            user = User(username=email, email=email)
        user.is_staff = True
        user.is_superuser = True
        user.is_active = True
        if created or options['password'] or options['reset_password']:
            user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f'Admin user {"created" if created else "updated"}: {email}'))
