"""Records the days a learner studies, for streaks and weekly goals."""
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from .models import LearningDay


def record_learning(user, *, study_seconds=0, lessons_completed=0):
    """Record meaningful learner activity for today (local time), atomically."""
    today = timezone.localdate()
    increments = {'actions': F('actions') + 1}
    if study_seconds:
        increments['study_seconds'] = F('study_seconds') + study_seconds
    if lessons_completed:
        increments['lessons_completed'] = F('lessons_completed') + lessons_completed
    if LearningDay.objects.filter(user=user, day=today).update(**increments):
        return
    try:
        with transaction.atomic():
            LearningDay.objects.create(user=user, day=today, study_seconds=study_seconds,
                                       lessons_completed=lessons_completed)
    except IntegrityError:
        LearningDay.objects.filter(user=user, day=today).update(**increments)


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
