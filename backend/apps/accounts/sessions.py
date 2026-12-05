from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils.crypto import constant_time_compare
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.utils import get_md5_hash_password
from rest_framework_simplejwt.views import TokenRefreshView


def lock_token_owner(token):
    return get_user_model().objects.select_for_update().filter(
        **{api_settings.USER_ID_FIELD: token.get(api_settings.USER_ID_CLAIM)},
        is_active=True,
    ).first()


class SessionRefreshSerializer(TokenRefreshSerializer):
    @transaction.atomic
    def validate(self, attrs):
        token = RefreshToken(attrs['refresh'])
        user = lock_token_owner(token)
        if user is None or not constant_time_compare(
            token.get(api_settings.REVOKE_TOKEN_CLAIM, ''),
            get_md5_hash_password(user.password),
        ):
            raise InvalidToken('Session expired. Sign in again.')
        # Validate the token again after locking so overlapping requests cannot both rotate it.
        return super().validate(attrs)


class SessionRefreshView(TokenRefreshView):
    serializer_class = SessionRefreshSerializer


class LogoutRequest(serializers.Serializer):
    refresh = serializers.CharField(max_length=4096)


class LogoutView(APIView):
    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)

    @transaction.atomic
    def post(self, request):
        serializer = LogoutRequest(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializer.validated_data['refresh'])
            lock_token_owner(token)
            token.blacklist()
        except TokenError:
            pass
        return Response(status=204)
