"""Records the days a learner studies, for streaks and weekly goals."""
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from .models import LearningDay


def record_learning(user):
    """Count one learning action for today (local time). Safe to call from concurrent requests."""
    today = timezone.localdate()
    if LearningDay.objects.filter(user=user, day=today).update(actions=F('actions') + 1):
        return
    try:
        with transaction.atomic():
            LearningDay.objects.create(user=user, day=today)
    except IntegrityError:
        LearningDay.objects.filter(user=user, day=today).update(actions=F('actions') + 1)


def streaks(days, today):
    """Current streak counts back from today, or from yesterday if nothing was done yet today."""
    active = set(days)
    start = today if today in active else today - timedelta(days=1)
    current = 0
    while start - timedelta(days=current) in active:
        current += 1
    longest = run = 0
    previous = None
    for day in sorted(active):
        run = run + 1 if previous and day - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day
    return current, longest
