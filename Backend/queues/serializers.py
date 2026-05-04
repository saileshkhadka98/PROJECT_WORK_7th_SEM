from rest_framework import serializers
from .models import Token


class TokenSerializer(serializers.ModelSerializer):
    ect_minutes = serializers.SerializerMethodField()
    patient_name = serializers.SerializerMethodField()

    class Meta:
        model = Token
        fields = (
            'id',
            'token_number',
            'patient',
            'patient_name',
            'guest_name',
            'doctor',
            'urgency',
            'priority_score',
            'status',
            'issued_at',
            'ect_minutes',
            'fee_amount',
            'fee_paid'
        )
        read_only_fields = (
            'token_number',
            'priority_score',
            'issued_at',
            'fee_amount'
        )

    def get_patient_name(self, obj):
        if obj.patient:
            return obj.patient.user.username
        return obj.guest_name or 'Walk-in'

    def get_ect_minutes(self, obj):
        from .utils import calculate_ect
        try:
            waiting_tokens = list(
                Token.objects.filter(
                    doctor=obj.doctor,
                    status='waiting'
                ).order_by('-priority_score')
                .values_list('id', flat=True)
            )
            position = waiting_tokens.index(obj.id) + 1
            return calculate_ect(position, obj.doctor)
        except ValueError:
            return 0
        
class CallNextSerializer(serializers.Serializer):
    doctor = serializers.IntegerField(help_text="The ID of the doctor calling the next patient.")        

class TokenCreateSerializer(serializers.ModelSerializer):
    class Meta:
        # ADDED: fee_paid to the creation process
        fee_paid = serializers.BooleanField(default=False, write_only=True)
        model = Token
        # Removed 'appointment' to focus strictly on patient/guest, doctor, and urgency
        fields = ('doctor', 'urgency', 'patient', 'guest_name', 'fee_paid')