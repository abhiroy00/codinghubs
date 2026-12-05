import time

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from ...notifications import check_push_receipts, dispatch, queue_reminders


class Command(BaseCommand):
    help = 'Queue class reminders, deliver enabled notifications and check Expo push receipts.'

    def add_arguments(self, parser):
        parser.add_argument('--watch', action='store_true', help='Repeat the cycle every minute.')

    def handle(self, *args, **options):
        while True:
            close_old_connections()
            queue_reminders()
            check_push_receipts()
            dispatch()
            if not options['watch']:
                return
            time.sleep(60)
