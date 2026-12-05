from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.forms import PasswordResetForm, SetPasswordForm
from django.contrib.auth.tokens import default_token_generator
from django.db import transaction
from django.utils.http import urlsafe_base64_decode
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView


class RecoveryThrottle(AnonRateThrottle):
    scope = 'password_reset'


class RecoveryView(APIView):
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    throttle_classes = (RecoveryThrottle,)


class ResetRequest(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class PasswordResetRequestView(RecoveryView):
    def post(self, request):
        if not settings.DEBUG and settings.EMAIL_BACKEND.endswith('.console.EmailBackend'):
            return Response({'detail': 'Password recovery is temporarily unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = ResetRequest(data=request.data)
        serializer.is_valid(raise_exception=True)
        form = PasswordResetForm(serializer.validated_data)
        if not form.is_valid():
            raise serializers.ValidationError({'email': list(form.errors['email'])})
        site = urlsplit(settings.SITE_URL)
        form.save(
            domain_override=site.netloc,
            use_https=site.scheme == 'https',
            subject_template_name='accounts/reset_subject.txt',
            email_template_name='accounts/reset_email.txt',
        )
        return Response({'detail': 'If an eligible account exists, a reset link will be sent.'}, status=202)


class ResetConfirmation(serializers.Serializer):
    uid = serializers.CharField(max_length=128)
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class PasswordResetConfirmView(RecoveryView):
    @transaction.atomic
    def post(self, request):
        serializer = ResetConfirmation(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = None
        try:
            user_id = int(urlsafe_base64_decode(data['uid']).decode())
            if 0 < user_id < 2**63:
                user = get_user_model().objects.select_for_update().filter(pk=user_id, is_active=True).first()
        except (ValueError, OverflowError):
            pass
        if user is None or not user.has_usable_password() or not default_token_generator.check_token(user, data['token']):
            raise serializers.ValidationError({'detail': 'This reset link is invalid or has expired.'})
        form = SetPasswordForm(user, {'new_password1': data['password'], 'new_password2': data['password']})
        if not form.is_valid():
            raise serializers.ValidationError({'password': list(form.errors['new_password2'])})
        form.save()
        return Response(status=204)
