from django.db.models import F, Q

from apps.payments.models import Order
from .models import Enrollment


def eligible_enrollments():
    return Enrollment.objects.filter(revoked_at__isnull=True).filter(
        Q(order__isnull=True, granted_by__isnull=False)
        | Q(order__status=Order.STATUS_PAID, order__user_id=F('user_id'), order__course_id=F('course_id')),
    )
