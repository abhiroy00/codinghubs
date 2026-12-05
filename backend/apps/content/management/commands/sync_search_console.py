import time

from django.core.management.base import BaseCommand, CommandError

from apps.content import search_console


class Command(BaseCommand):
    help = 'Refresh Google Search Console clicks/impressions and index status for published blog posts and case studies.'

    def add_arguments(self, parser):
        parser.add_argument('--limit', type=int, default=60, help='How many posts to inspect per content type (daily quota: 2,000 per property).')
        parser.add_argument('--watch', action='store_true', help='Keep syncing every --interval seconds.')
        parser.add_argument('--interval', type=int, default=12 * 3600, help='Seconds between runs with --watch (default 12 hours).')

    def handle(self, *args, limit, watch=False, interval=43200, **options):
        while True:
            if not search_console.is_configured():
                message = 'Search Console is not connected. Set GSC_SERVICE_ACCOUNT_B64 (or GSC_SERVICE_ACCOUNT_JSON) first.'
                if not watch:
                    raise CommandError(message)
                self.stdout.write(self.style.WARNING(f'{message} Waiting…'))
            else:
                try:
                    self.stdout.write(str(search_console.sync_blogs(limit=limit)))
                    self.stdout.write(str(search_console.sync_case_studies(limit=limit)))
                except Exception as error:  # noqa: BLE001 - one bad run (API hiccup, quota) must not crash the watcher
                    self.stdout.write(self.style.WARNING(f'Search Console sync failed: {error}'))
            if not watch:
                return
            time.sleep(max(3600, interval))
