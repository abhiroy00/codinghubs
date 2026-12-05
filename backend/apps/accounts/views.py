from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .roles import is_educator
from .serializers import ProfileNameSerializer, RegisterSerializer, UserSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            },
            status=201,
        )


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        roles = ['student']
        if is_educator(user):
            roles.append('educator')
        if user.is_staff:
            roles.append('staff')
        if user.is_superuser:
            roles.append('administrator')
        response = Response({'user': UserSerializer(user).data, 'roles': roles})
        response['Cache-Control'] = 'private, no-store'
        return response

    def patch(self, request):
        serializer = ProfileNameSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        for field, value in serializer.validated_data.items():
            setattr(request.user, field, value)
        if serializer.validated_data:
            request.user.save(update_fields=list(serializer.validated_data))
        return self.get(request)
