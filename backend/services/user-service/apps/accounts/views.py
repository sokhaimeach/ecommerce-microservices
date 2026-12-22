"""Thin DRF views for user-service authentication, profiles, addresses, and RBAC."""

import os

import requests
from django.conf import settings
from django.db import connection
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.authentication import generate_tokens_for_user
from apps.accounts.models import CustomerAddress, User
from apps.accounts.selectors import (
    list_customers,
    list_staff_and_riders,
    list_user_addresses,
    parse_bool_query_param,
)
from apps.accounts.serializers import (
    CustomerAddressSerializer,
    GoogleAuthSerializer,
    LogoutSerializer,
    PasswordChangeSerializer,
    RefreshTokenSerializer,
    StaffAccountCreateSerializer,
    UserDetailSerializer,
    UserLoginSerializer,
    UserRegistrationSerializer,
    UserRoleUpdateSerializer,
)
from apps.accounts.services import (
    AccountServiceError,
    change_user_password,
    get_or_provision_google_user,
    logout_user_session,
    rotate_refresh_token,
    update_user_role,
    verify_google_oauth_identity,
)
from py_common.auth import extract_bearer_token
from py_common.permissions import IsStaffOrAdmin, IsSuperUser


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as exc:
            db_status = f"unhealthy: {exc}"

        return Response(
            {
                "service": "user-service",
                "status": "healthy" if db_status == "healthy" else "degraded",
                "database": db_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK if db_status == "healthy" else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class RegisterView(generics.CreateAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = UserRegistrationSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "message": "User registered successfully.",
                "user": UserDetailSerializer(user).data,
                "tokens": generate_tokens_for_user(user),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response(
            {
                "message": "Login successful.",
                "user": UserDetailSerializer(user).data,
                "tokens": generate_tokens_for_user(user),
            },
            status=status.HTTP_200_OK,
        )


class AdminLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if not (user.is_staff or user.is_superuser):
            return Response(
                {
                    "error": {
                        "code": "FORBIDDEN",
                        "message": "Access restricted. Administrator privileges required.",
                    }
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(
            {
                "message": "Admin login successful.",
                "user": UserDetailSerializer(user).data,
                "tokens": generate_tokens_for_user(user),
            },
            status=status.HTTP_200_OK,
        )


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        client_id = (os.environ.get("GOOGLE_CLIENT_ID") or getattr(settings, "GOOGLE_CLIENT_ID", "")).strip()
        client_secret = (os.environ.get("GOOGLE_CLIENT_SECRET") or getattr(settings, "GOOGLE_CLIENT_SECRET", "")).strip()

        try:
            email, name = verify_google_oauth_identity(
                code=serializer.validated_data.get("code", ""),
                redirect_uri=serializer.validated_data.get("redirect_uri", ""),
                id_token_str=serializer.validated_data.get("id_token", ""),
                client_id=client_id,
                client_secret=client_secret,
                http_client=requests,
            )
            user, is_new = get_or_provision_google_user(email=email, name=name)
        except AccountServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)

        return Response(
            {
                "message": "Google authentication successful.",
                "is_new": is_new,
                "user": UserDetailSerializer(user).data,
                "tokens": generate_tokens_for_user(user),
            },
            status=status.HTTP_201_CREATED if is_new else status.HTTP_200_OK,
        )


class RefreshTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RefreshTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tokens = rotate_refresh_token(
            user=serializer.validated_data["user"],
            old_payload=serializer.validated_data["refresh_payload"],
        )
        return Response(
            {"access": tokens["access"], "refresh": tokens["refresh"]},
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user_session(
            access_token=extract_bearer_token(request),
            refresh_token=(serializer.validated_data.get("refresh") or "").strip(),
        )
        return Response({"message": "Logged out successfully."}, status=status.HTTP_200_OK)


class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        tokens = change_user_password(
            user=request.user,
            new_password=serializer.validated_data["new_password"],
        )
        return Response(
            {"message": "Password changed successfully.", "tokens": tokens},
            status=status.HTTP_200_OK,
        )


class CurrentUserView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserDetailSerializer

    def get_object(self):
        return self.request.user


class UserDetailView(generics.RetrieveAPIView):
    permission_classes = [IsStaffOrAdmin]
    queryset = User.objects.all()
    serializer_class = UserDetailSerializer
    lookup_field = "id"


class AddressListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CustomerAddressSerializer

    def get_queryset(self):
        return list_user_addresses(self.request.user)


class AddressDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CustomerAddressSerializer

    def get_queryset(self):
        return CustomerAddress.objects.filter(user=self.request.user)


class AdminDirectoryPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class AdminCustomerDirectoryView(generics.ListAPIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = UserDetailSerializer
    pagination_class = AdminDirectoryPagination

    def get_queryset(self):
        return list_customers(
            search=(self.request.query_params.get("search") or "").strip(),
            is_active=parse_bool_query_param(self.request.query_params.get("is_active")),
            city_province=(self.request.query_params.get("city_province") or "").strip(),
        )


class AdminStaffListCreateView(generics.ListCreateAPIView):
    pagination_class = AdminDirectoryPagination

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsSuperUser()]
        return [IsStaffOrAdmin()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return StaffAccountCreateSerializer
        return UserDetailSerializer

    def get_queryset(self):
        return list_staff_and_riders(
            role=(self.request.query_params.get("role") or "").strip().lower(),
            search=(self.request.query_params.get("search") or "").strip(),
            is_active=parse_bool_query_param(self.request.query_params.get("is_active")),
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserDetailSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserRoleUpdateView(APIView):
    permission_classes = [IsSuperUser]

    def patch(self, request, id):
        try:
            target = update_user_role(
                target_id=id,
                acting_user_id=getattr(request.user, "id", None),
                serializer_cls=UserRoleUpdateSerializer,
                payload=request.data,
                request=request,
            )
        except AccountServiceError as exc:
            return Response({"error": exc.message}, status=exc.status_code)

        return Response(UserDetailSerializer(target).data, status=status.HTTP_200_OK)
