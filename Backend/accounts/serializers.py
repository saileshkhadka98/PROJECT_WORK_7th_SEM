from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import User, Doctor


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password]
    )
    password2 = serializers.CharField(
        write_only=True,
        required=True
    )

    class Meta:
        model = User
        fields = (
            'username',
            'email',
            'password',
            'password2',
            'role'
        )

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError(
                {"password": "Passwords do not match!"}
            )
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2')
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            role=validated_data.get('role', 'patient')
        )
        return user

class DoctorSerializer(serializers.ModelSerializer):
    username= serializers.SerializerMethodField()
    class Meta:
        model = Doctor
        fields = (
            'id',
            'user',
            'username',
            'specialization',
            'doctor_type',
            'avg_consultation_time',
            'room_number',
            'is_available',
            'phone',
            'nmc_registration_number'
        )
    def get_username(self, obj):
        return obj.user.username
    
class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)    
    
