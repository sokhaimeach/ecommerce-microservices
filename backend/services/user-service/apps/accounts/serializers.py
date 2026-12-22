from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from apps.accounts.models import User, CustomerAddress
from apps.accounts.authentication import decode_token


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ['id', 'email', 'username', 'first_name', 'last_name', 'phone', 'telegram', 'password']

    def create(self, validated_data):
        password = validated_data.pop('password')
        return User.objects.create_user(password=password, **validated_data)


class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs.get('email', '').strip().lower()
        password = attrs.get('password')
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            raise serializers.ValidationError({"error": "Invalid email or password."})

        if not user.check_password(password):
            raise serializers.ValidationError({"error": "Invalid email or password."})

        if not user.is_active:
            raise serializers.ValidationError({"error": "Account is disabled."})

        attrs['user'] = user
        return attrs


class RefreshTokenSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def validate(self, attrs):
        refresh = attrs.get('refresh')
        payload = decode_token(refresh, token_type='refresh')
        user_id = payload.get('user_id')
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            raise serializers.ValidationError("User associated with token no longer exists.")
        if not user.is_active:
            raise serializers.ValidationError("User account is inactive.")
        attrs['user'] = user
        attrs['refresh_payload'] = payload
        return attrs


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=False, allow_blank=True)


class GoogleAuthSerializer(serializers.Serializer):
    code = serializers.CharField(required=False, allow_blank=True)
    redirect_uri = serializers.URLField(required=False, allow_blank=True)
    id_token = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        code = (attrs.get('code') or '').strip()
        redirect_uri = (attrs.get('redirect_uri') or '').strip()
        id_token = (attrs.get('id_token') or '').strip()

        if not code and not id_token:
            raise serializers.ValidationError(
                "Either an OAuth authorization 'code' (with 'redirect_uri') or a verified Google 'id_token' is required."
            )
        if code and not redirect_uri:
            raise serializers.ValidationError(
                {"redirect_uri": "An explicit 'redirect_uri' is required when exchanging an authorization code."}
            )
        attrs['code'] = code
        attrs['redirect_uri'] = redirect_uri
        attrs['id_token'] = id_token
        return attrs


class CustomerAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerAddress
        fields = [
            'id', 'user', 'full_name', 'phone', 'telegram',
            'city_province', 'khan_district', 'sangkat_commune',
            'street_address', 'landmark', 'is_default', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def create(self, validated_data):
        user = self.context['request'].user
        validated_data['user'] = user
        if validated_data.get('is_default'):
            CustomerAddress.objects.filter(user=user, is_default=True).update(is_default=False)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if validated_data.get('is_default'):
            CustomerAddress.objects.filter(user=instance.user, is_default=True).exclude(pk=instance.pk).update(
                is_default=False
            )
        return super().update(instance, validated_data)


class UserDetailSerializer(serializers.ModelSerializer):
    addresses = CustomerAddressSerializer(many=True, read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name',
            'phone', 'telegram', 'role', 'addresses',
            'is_staff', 'is_superuser', 'is_active', 'date_joined',
        ]
        read_only_fields = ['id', 'email', 'role', 'is_staff', 'is_superuser', 'is_active', 'date_joined']


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    def validate(self, attrs):
        user = self.context['request'].user
        current_password = attrs.get('current_password')
        new_password = attrs.get('new_password')
        confirm_password = attrs.get('confirm_password')

        if not user.has_usable_password() or not user.check_password(current_password):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})

        if confirm_password is not None and confirm_password != new_password:
            raise serializers.ValidationError({"confirm_password": "New password and confirmation do not match."})

        if new_password == current_password:
            raise serializers.ValidationError(
                {"new_password": "New password must be different from your current password."}
            )

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})

        return attrs


class StaffAccountCreateSerializer(serializers.Serializer):
    STAFF_OR_RIDER_CHOICES = (
        (User.Role.STAFF, 'Staff'),
        (User.Role.RIDER, 'Rider'),
    )

    email = serializers.EmailField()
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, default='')
    telegram = serializers.CharField(max_length=64, required=False, allow_blank=True, default='')
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(choices=STAFF_OR_RIDER_CHOICES, default=User.Role.STAFF)
    is_superuser = serializers.BooleanField(required=False, default=False)
    is_active = serializers.BooleanField(required=False, default=True)

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return normalized

    def validate(self, attrs):
        role = attrs.get('role', User.Role.STAFF)
        is_superuser = attrs.get('is_superuser', False)
        if is_superuser and role != User.Role.STAFF:
            raise serializers.ValidationError(
                {"is_superuser": "Only users with the 'staff' role can be granted superuser privileges."}
            )

        username = (attrs.get('username') or '').strip()
        if username:
            if User.objects.filter(username__iexact=username).exists():
                raise serializers.ValidationError({"username": "A user with this username already exists."})
            attrs['username'] = username
        else:
            base = attrs['email'].split('@')[0].replace('.', '_').replace('-', '_') or 'staff'
            candidate = base
            counter = 1
            while User.objects.filter(username=candidate).exists():
                candidate = f"{base}_{counter}"
                counter += 1
            attrs['username'] = candidate

        try:
            validate_password(attrs['password'])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})

        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        role = validated_data['role']
        is_superuser = validated_data.get('is_superuser', False)
        is_staff = (role == User.Role.STAFF) or is_superuser

        return User.objects.create_user(
            email=validated_data['email'],
            username=validated_data['username'],
            password=password,
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            phone=validated_data.get('phone', ''),
            telegram=validated_data.get('telegram', ''),
            role=role,
            is_staff=is_staff,
            is_superuser=is_superuser,
            is_active=validated_data.get('is_active', True),
        )


class UserRoleUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=User.Role.choices, required=False)
    is_staff = serializers.BooleanField(required=False)
    is_superuser = serializers.BooleanField(required=False)
    is_active = serializers.BooleanField(required=False)

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide at least one of 'role', 'is_staff', 'is_superuser', or 'is_active'.")

        target: User = self.instance
        role_provided = 'role' in attrs
        is_staff_provided = 'is_staff' in attrs
        is_superuser_provided = 'is_superuser' in attrs

        new_role = attrs.get('role', target.role)
        new_is_staff = attrs.get('is_staff', target.is_staff)
        new_is_superuser = attrs.get('is_superuser', target.is_superuser)
        new_is_active = attrs.get('is_active', target.is_active)

        if role_provided:
            if new_role in (User.Role.CUSTOMER, User.Role.RIDER):
                if (is_staff_provided and new_is_staff) or (is_superuser_provided and new_is_superuser):
                    raise serializers.ValidationError(
                        {"role": "Non-staff roles cannot have staff or superuser privileges."}
                    )
                new_is_staff = False
                new_is_superuser = False
            elif new_role == User.Role.STAFF:
                if is_staff_provided and not new_is_staff:
                    raise serializers.ValidationError(
                        {"is_staff": "Users with the 'staff' role must have is_staff=True."}
                    )
                new_is_staff = True

        if is_superuser_provided:
            if new_is_superuser:
                new_is_staff = True
                new_role = User.Role.STAFF

        if is_staff_provided and not role_provided:
            if new_is_staff:
                new_role = User.Role.STAFF
            else:
                if is_superuser_provided and new_is_superuser:
                    raise serializers.ValidationError(
                        {"is_superuser": "A superuser must also have is_staff=True."}
                    )
                new_is_superuser = False
                if new_role == User.Role.STAFF:
                    new_role = User.Role.CUSTOMER

        attrs['resolved_role'] = new_role
        attrs['resolved_is_staff'] = new_is_staff
        attrs['resolved_is_superuser'] = new_is_superuser
        attrs['resolved_is_active'] = new_is_active
        return attrs
