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
            'phone', 'telegram', 'addresses',
            'is_staff', 'is_superuser', 'is_active', 'date_joined',
        ]
        read_only_fields = ['id', 'email', 'is_staff', 'is_superuser', 'is_active', 'date_joined']
