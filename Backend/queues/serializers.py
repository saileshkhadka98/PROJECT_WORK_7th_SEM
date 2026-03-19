from rest_framework import serializers
from .models import Token


class TokenSerializer(serializers.ModelSerializer):
    ect_minutes = serializers.SerializerMethodField()

    class Meta:
        model = Token
        fields = (
            'id',
            'token_number',
            'patient',
            'doctor',
            'urgency',
            'priority_score',
            'status',
            'is_appointment',
            'issued_at',
            'ect_minutes',
        )
        read_only_fields = (
            'token_number',
            'priority_score',
            'issued_at',
        )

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
