from rest_framework import serializers
from .models import Prescription


class PrescriptionSerializer(serializers.ModelSerializer):
    doctor_username = serializers.SerializerMethodField()
    doctor_specialization = serializers.SerializerMethodField()
    patient_username = serializers.SerializerMethodField()
    patient_phone = serializers.SerializerMethodField()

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
            'doctor_username',
            'doctor_specialization',
            'patient_username',
            'patient_phone',

        )
        read_only_fields = (
            'patient',
            'doctor',
            'issued_at',
        )

    
    def get_patient_phone(self, obj):
        try:
            # Matches the logic we used in the Visit History[cite: 1, 4]
            return getattr(obj.patient, 'phone', getattr(obj.patient, 'phone_number', "N/A"))
        except Exception:
            return "N/A"

    def get_doctor_username(self, obj):
        try:
            return obj.doctor.user.username
        except Exception:
            return None

    def get_doctor_specialization(self, obj):
        try:
            return obj.doctor.specialization
        except Exception:
            return None

    def get_patient_username(self, obj):
        try:
            return obj.patient.user.username
        except Exception:
            return None

class UpdatePrescriptionRequestSerializer(serializers.Serializer):
    symptoms = serializers.CharField(
        required=False,
        help_text='Updated symptoms description'
    )
    diagnosis = serializers.CharField(
        required=False,
        help_text='Updated diagnosis'
    )
    medicines = serializers.ListField(
        child=serializers.DictField(),
        required=False,
        help_text='List of medicines: [{name, dosage, frequency, duration}]'
    )
    instructions = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text='Special instructions for patient'
    )
    follow_up_date = serializers.DateField(
        required=False,
        allow_null=True,
        help_text='Follow-up date in YYYY-MM-DD format'
    )