from rest_framework import serializers
from .models import Prescription


class PrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Prescription
        fields = (
            'id',
            'patient',
            'doctor',
            'appointment',
            'symptoms',
            'diagnosis',
            'medicines',
            'instructions',
            'follow_up_date',
            'issued_at',
        )
        read_only_fields = (
            'patient',
            'doctor',
            'issued_at',
        )
