import hashlib
import hmac
import json
import logging

import razorpay
import requests
from django.conf import settings
from django.db import transaction
from django.db.models import Exists, OuterRef
from django.http import HttpResponse
from rest_framework import permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.courses.models import Course
from apps.enrollments.access import eligible_enrollments
from apps.enrollments.models import Enrollment

from .models import Order
from .razorpay_client import get_client
from .serializers import CreateOrderSerializer, VerifyPaymentSerializer

logger = logging.getLogger(__name__)


class MyOrdersView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        response['Cache-Control'] = 'private, no-store'
        return response

    def get(self, request):
        eligible = eligible_enrollments().filter(user=request.user, course_id=OuterRef('course_id'))
        orders = Order.objects.filter(user=request.user).select_related('course').annotate(
            access_active=Exists(eligible)).order_by('-created_at', '-pk')
        paginator = PageNumberPagination()
        paginator.page_size = 20
        page = paginator.paginate_queryset(orders, request)
        return paginator.get_paginated_response([
            {'id': order.pk, 'course_name': order.course.name, 'amount_paise': order.amount, 'currency': 'INR',
             'status': order.status, 'order_reference': order.razorpay_order_id,
             'payment_reference': order.razorpay_payment_id if order.status == Order.STATUS_PAID else '',
             'created_at': order.created_at, 'access_active': order.access_active}
            for order in page
        ])


def confirm_order(order_id, payment_id):
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        if order.status != Order.STATUS_PAID or not order.razorpay_payment_id:
            order.status = Order.STATUS_PAID
            order.razorpay_payment_id = payment_id
            order.save(update_fields=['status', 'razorpay_payment_id', 'updated_at'])
        if order.user_id:
            Enrollment.objects.get_or_create(user_id=order.user_id, course_id=order.course_id, defaults={'order': order})


class CreateOrderView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Courses added in the admin panel have no confirmed online fee: learners enquire instead of paying here.
        course = Course.objects.filter(pk=serializer.validated_data['course_id'], is_active=True, is_custom=False).first()
        if not course:
            return Response({'detail': 'Course not found.'}, status=status.HTTP_404_NOT_FOUND)

        if Enrollment.objects.filter(user=request.user, course=course).exists():
            return Response({'detail': 'You are already enrolled in this course.'}, status=status.HTTP_400_BAD_REQUEST)

        amount = course.price_paise
        client = get_client()
        try:
            rp_order = client.order.create({
                'amount': amount,
                'currency': 'INR',
                'notes': {'course_id': str(course.id), 'user_id': str(request.user.id)},
            })
        except (razorpay.errors.BadRequestError, razorpay.errors.GatewayError, razorpay.errors.ServerError, requests.RequestException) as exc:
            logger.error('Razorpay order.create failed for course %s: %s', course.id, exc)
            return Response(
                {'detail': 'Payment gateway is not available right now. Please try again later.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        order = Order.objects.create(
            user=request.user,
            course=course,
            razorpay_order_id=rp_order['id'],
            amount=amount,
        )

        return Response(
            {
                'order_id': order.razorpay_order_id,
                'amount': amount,
                'currency': 'INR',
                'key': settings.RAZORPAY_KEY_ID,
                'course_name': course.name,
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyPaymentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = VerifyPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        order = Order.objects.filter(
            razorpay_order_id=data['razorpay_order_id'], user=request.user
        ).first()
        if not order:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)

        client = get_client()
        try:
            client.utility.verify_payment_signature({
                'razorpay_order_id': data['razorpay_order_id'],
                'razorpay_payment_id': data['razorpay_payment_id'],
                'razorpay_signature': data['razorpay_signature'],
            })
        except razorpay.errors.SignatureVerificationError:
            return Response({'detail': 'Signature verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

        # The signature proves the callback came from Razorpay; it does not prove the payment
        # matches this order. Ask the gateway, exactly as the store checkout does.
        try:
            info = client.payment.fetch(data['razorpay_payment_id'])
        except Exception as exc:  # noqa: BLE001 - the SDK raises several types
            logger.error('Could not fetch course payment %s: %s', data['razorpay_payment_id'], exc)
            return Response(
                {'detail': 'Could not confirm the payment with the gateway. Please try again.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        try:
            paid_amount = int(info.get('amount', -1))
        except (TypeError, ValueError):
            paid_amount = -1
        if (info.get('order_id') != order.razorpay_order_id or paid_amount != order.amount
                or info.get('currency') != 'INR'):
            logger.error(
                'Course payment mismatch for order %s: %s', order.razorpay_order_id,
                {k: info.get(k) for k in ('order_id', 'amount', 'currency')},
            )
            return Response({'detail': 'The payment does not match this order.'}, status=status.HTTP_400_BAD_REQUEST)
        if info.get('status') == 'failed':
            Order.objects.filter(pk=order.pk).exclude(status=Order.STATUS_PAID).update(status=Order.STATUS_FAILED)
            return Response({'detail': 'The payment failed.', 'status': Order.STATUS_FAILED}, status=status.HTTP_400_BAD_REQUEST)
        if info.get('status') != 'captured':
            return Response({'detail': 'The payment is not captured yet.', 'status': order.status}, status=status.HTTP_202_ACCEPTED)

        confirm_order(order.pk, data['razorpay_payment_id'])
        return Response({'detail': 'Payment verified.', 'status': Order.STATUS_PAID})


class RazorpayWebhookView(APIView):
    """Server-to-server fallback: reconciles an order even if the browser
    callback in VerifyPaymentView never fires (closed tab, dropped network)."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        secret = settings.RAZORPAY_WEBHOOK_SECRET
        signature = request.headers.get('X-Razorpay-Signature', '')
        body = request.body

        if not secret:
            return Response({'detail': 'Webhook secret not configured.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            return Response({'detail': 'Invalid signature.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            payload = json.loads(body)
        except ValueError:
            return Response({'detail': 'Bad payload.'}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(payload, dict):
            return Response({'detail': 'Bad payload.'}, status=status.HTTP_400_BAD_REQUEST)
        event = payload.get('event', '')
        if event not in ('payment.captured', 'order.paid', 'payment.failed'):
            return HttpResponse(status=200)
        try:
            entity = payload.get('payload', {}).get('payment', {}).get('entity', {})
            razorpay_order_id = entity.get('order_id')
        except AttributeError:
            return Response({'detail': 'Bad payment payload.'}, status=status.HTTP_400_BAD_REQUEST)
        if not razorpay_order_id:
            return HttpResponse(status=200)
        razorpay_payment_id = entity.get('id')

        if event in ('payment.captured', 'order.paid'):
            order = Order.objects.filter(razorpay_order_id=razorpay_order_id).first()
            if order:
                if (not isinstance(razorpay_payment_id, str) or not 1 <= len(razorpay_payment_id) <= 64
                        or entity.get('status') != 'captured'
                        or entity.get('amount') != order.amount or entity.get('currency') != 'INR'):
                    return Response({'detail': 'Captured payment does not match this order.'}, status=status.HTTP_400_BAD_REQUEST)
                confirm_order(order.pk, razorpay_payment_id)
        else:
            Order.objects.filter(razorpay_order_id=razorpay_order_id).exclude(status=Order.STATUS_PAID).update(
                status=Order.STATUS_FAILED
            )

        return HttpResponse(status=200)
