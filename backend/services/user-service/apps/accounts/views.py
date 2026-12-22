import datetime
import os

import requests
from django.conf import settings
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.authentication import decode_token, generate_tokens_for_user
from apps.accounts.models import CustomerAddress, User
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
from py_common.auth import extract_bearer_token, revoke_token_jti
from py_common.permissions import IsStaffOrAdmin, IsSuperUser


def _remaining_ttl_seconds(payload: dict, default_ttl: int = 86400) -> int:
    exp = payload.get("exp")
    if isinstance(exp, (int, float)):
        now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
        return max(int(exp - now_ts), 1)
    return default_ttl


def _is_truthy_claim(value) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() == "true"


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
        tokens = generate_tokens_for_user(user)
        user_data = UserDetailSerializer(user).data
        return Response(
            {
                "message": "User registered successfully.",
                "user": user_data,
                "tokens": tokens,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        tokens = generate_tokens_for_user(user)
        user_data = UserDetailSerializer(user).data
        return Response(
            {
                "message": "Login successful.",
                "user": user_data,
                "tokens": tokens,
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

        tokens = generate_tokens_for_user(user)
        user_data = UserDetailSerializer(user).data
        return Response(
            {
                "message": "Admin login successful.",
                "user": user_data,
                "tokens": tokens,
            },
            status=status.HTTP_200_OK,
        )


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        code = serializer.validated_data.get("code", "")
        redirect_uri = serializer.validated_data.get("redirect_uri", "")
        id_token_str = serializer.validated_data.get("id_token", "")

        client_id = (os.environ.get("GOOGLE_CLIENT_ID") or getattr(settings, "GOOGLE_CLIENT_ID", "")).strip()
        client_secret = (os.environ.get("GOOGLE_CLIENT_SECRET") or getattr(settings, "GOOGLE_CLIENT_SECRET", "")).strip()

        email = ""
        name = ""

        if code:
            if not client_id or not client_secret:
                return Response(
                    {"error": "Google OAuth is not properly configured on the server (missing client credentials)."},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            try:
                token_resp = requests.post(
                    "https://oauth2.googleapis.com/token",
                    data={
                        "code": code,
                        "client_id": client_id,
                        "client_secret": client_secret,
                        "redirect_uri": redirect_uri,
                        "grant_type": "authorization_code",
                    },
                    timeout=10,
                )
            except Exception as exc:
                return Response(
                    {"error": f"Failed to contact Google OAuth servers: {exc}"},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            if not token_resp.ok:
                err_data = (
                    token_resp.json()
                    if "application/json" in token_resp.headers.get("Content-Type", "")
                    else token_resp.text
                )
                err_desc = (
                    err_data.get("error_description") or err_data.get("error")
                    if isinstance(err_data, dict)
                    else str(err_data)
                )
                return Response(
                    {"error": f"Google authorization failed: {err_desc}"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            token_data = token_resp.json()
            access_token = token_data.get("access_token")
            if not access_token:
                return Response(
                    {"error": "No access token received from Google."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                userinfo_resp = requests.get(
                    "https://www.googleapis.com/oauth2/v3/userinfo",
                    headers={"Authorization": f"Bearer {access_token}"},
                    timeout=10,
                )
            except Exception as exc:
                return Response(
                    {"error": f"Failed to fetch user profile from Google: {exc}"},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            if not userinfo_resp.ok:
                return Response(
                    {"error": "Failed to fetch user profile from Google."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            userinfo = userinfo_resp.json()
            if not _is_truthy_claim(userinfo.get("email_verified")):
                return Response(
                    {"error": "Google account email address is not verified."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            email = (userinfo.get("email") or "").strip().lower()
            name = (
                userinfo.get("name")
                or f"{userinfo.get('given_name', '')} {userinfo.get('family_name', '')}"
            ).strip()

        elif id_token_str:
            if not client_id:
                return Response(
                    {"error": "Google OAuth is not properly configured on the server (missing client ID)."},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            try:
                verify_resp = requests.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"id_token": id_token_str},
                    timeout=10,
                )
            except Exception as exc:
                return Response(
                    {"error": f"Failed to verify Google ID token: {exc}"},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            if not verify_resp.ok:
                return Response(
                    {"error": "Invalid Google ID token."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            info = verify_resp.json()
            if info.get("aud") != client_id:
                return Response(
                    {"error": "Google ID token audience mismatch."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not _is_truthy_claim(info.get("email_verified")):
                return Response(
                    {"error": "Google account email address is not verified."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            email = (info.get("email") or "").strip().lower()
            name = (info.get("name") or "").strip()

        if not email:
            return Response(
                {"error": "No verified email address could be retrieved from Google."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not name:
            name = email.split("@")[0]

        name_parts = name.split()
        first_name = name_parts[0] if name_parts else email.split("@")[0]
        last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else ""

        user = User.objects.filter(email=email).first()
        is_new = False
        if not user:
            username = email.split("@")[0].replace(".", "_").replace("-", "_")
            base_username = username
            counter = 1
            while User.objects.filter(username=username).exists():
                username = f"{base_username}_{counter}"
                counter += 1

            user = User.objects.create(
                email=email,
                username=username,
                first_name=first_name,
                last_name=last_name,
                is_active=True,
                is_staff=False,
                is_superuser=False,
            )
            user.set_unusable_password()
            user.save()
            is_new = True
        else:
            if not user.is_active:
                return Response(
                    {"error": "User account is disabled."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not user.first_name and first_name:
                user.first_name = first_name
            if not user.last_name and last_name:
                user.last_name = last_name
            user.save()

        tokens = generate_tokens_for_user(user)
        user_data = UserDetailSerializer(user).data
        return Response(
            {
                "message": "Google authentication successful.",
                "is_new": is_new,
                "user": user_data,
                "tokens": tokens,
            },
            status=status.HTTP_201_CREATED if is_new else status.HTTP_200_OK,
        )


class RefreshTokenView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RefreshTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        old_payload = serializer.validated_data["refresh_payload"]

        # Rotate refresh token: revoke previous refresh JTI so it cannot be replayed
        if old_payload.get("jti"):
            revoke_token_jti(old_payload["jti"], ttl_seconds=_remaining_ttl_seconds(old_payload))

        tokens = generate_tokens_for_user(user)
        return Response(
            {
                "access": tokens["access"],
                "refresh": tokens["refresh"],
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        access_token = extract_bearer_token(request)
        if access_token:
            access_payload = decode_token(access_token, token_type="access")
            if access_payload.get("jti"):
                revoke_token_jti(
                    access_payload["jti"],
                    ttl_seconds=_remaining_ttl_seconds(access_payload),
                )

        refresh_token = (serializer.validated_data.get("refresh") or "").strip()
        if refresh_token:
            try:
                refresh_payload = decode_token(refresh_token, token_type="refresh")
                if refresh_payload.get("jti"):
                    revoke_token_jti(
                        refresh_payload["jti"],
                        ttl_seconds=_remaining_ttl_seconds(refresh_payload, default_ttl=86400 * 7),
                    )
            except Exception:
                # Ignore already-expired or invalid refresh token on logout
                pass

        return Response({"message": "Logged out successfully."}, status=status.HTTP_200_OK)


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
        return CustomerAddress.objects.filter(user=self.request.user).order_by("-is_default", "-created_at")


class AddressDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = CustomerAddressSerializer

    def get_queryset(self):
        return CustomerAddress.objects.filter(user=self.request.user)


class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])

        tokens = generate_tokens_for_user(user)
        return Response(
            {
                "message": "Password changed successfully.",
                "tokens": tokens,
            },
            status=status.HTTP_200_OK,
        )


class AdminDirectoryPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


def _parse_bool_param(value):
    if value is None:
        return None
    normalized = str(value).strip().lower()
    if normalized in ("true", "1", "yes"):
        return True
    if normalized in ("false", "0", "no"):
        return False
    return None


class AdminCustomerDirectoryView(generics.ListAPIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = UserDetailSerializer
    pagination_class = AdminDirectoryPagination

    def get_queryset(self):
        qs = (
            User.objects.filter(
                role=User.Role.CUSTOMER,
                is_staff=False,
                is_superuser=False,
            )
            .prefetch_related("addresses")
            .order_by("-date_joined", "-id")
        )

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(username__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone__icontains=search)
                | Q(telegram__icontains=search)
                | Q(addresses__city_province__icontains=search)
            ).distinct()

        is_active = _parse_bool_param(self.request.query_params.get("is_active"))
        if is_active is not None:
            qs = qs.filter(is_active=is_active)

        city_province = (self.request.query_params.get("city_province") or "").strip()
        if city_province:
            qs = qs.filter(addresses__city_province__iexact=city_province).distinct()

        return qs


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
        qs = (
            User.objects.filter(
                Q(role__in=[User.Role.STAFF, User.Role.RIDER])
                | Q(is_staff=True)
                | Q(is_superuser=True)
            )
            .prefetch_related("addresses")
            .order_by("-is_superuser", "-is_staff", "-date_joined", "-id")
        )

        role = (self.request.query_params.get("role") or "").strip().lower()
        if role in (User.Role.STAFF, User.Role.RIDER):
            qs = qs.filter(role=role)

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(username__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone__icontains=search)
                | Q(telegram__icontains=search)
            )

        is_active = _parse_bool_param(self.request.query_params.get("is_active"))
        if is_active is not None:
            qs = qs.filter(is_active=is_active)

        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserDetailSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserRoleUpdateView(APIView):
    permission_classes = [IsSuperUser]

    def patch(self, request, id):
        with transaction.atomic():
            target = User.objects.select_for_update().filter(id=id).first()
            if not target:
                return Response(
                    {"error": "User not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            serializer = UserRoleUpdateSerializer(
                instance=target,
                data=request.data,
                partial=True,
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)

            new_role = serializer.validated_data["resolved_role"]
            new_is_staff = serializer.validated_data["resolved_is_staff"]
            new_is_superuser = serializer.validated_data["resolved_is_superuser"]
            new_is_active = serializer.validated_data["resolved_is_active"]

            acting_user_id = getattr(request.user, "id", None)
            loses_superuser = target.is_superuser and not new_is_superuser
            loses_active = target.is_active and not new_is_active

            if acting_user_id == target.id and target.is_superuser and (loses_superuser or loses_active):
                return Response(
                    {"error": "Superusers cannot demote or deactivate their own account."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if target.is_superuser and target.is_active and (loses_superuser or loses_active):
                other_active_superusers = (
                    User.objects.select_for_update()
                    .filter(is_superuser=True, is_active=True)
                    .exclude(pk=target.pk)
                    .count()
                )
                if other_active_superusers == 0:
                    return Response(
                        {"error": "Cannot demote or deactivate the last active superuser account."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            target.role = new_role
            target.is_staff = new_is_staff
            target.is_superuser = new_is_superuser
            target.is_active = new_is_active
            target.save(update_fields=["role", "is_staff", "is_superuser", "is_active"])

        return Response(UserDetailSerializer(target).data, status=status.HTTP_200_OK)
