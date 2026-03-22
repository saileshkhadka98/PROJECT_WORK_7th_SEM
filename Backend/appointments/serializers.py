from rest_framework import serializers
from .models import TimeSlot, Appointment


class TimeSlotSerializer(serializers.ModelSerializer):
    class Meta:
        model = TimeSlot
        fields = (
            'id',
            'doctor',
            'date',
            'start_time',
            'end_time',
            'is_booked',
        )


class AppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.SerializerMethodField()
    patient_name = serializers.SerializerMethodField()
    slot_time = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = (
            'id',
            'patient',
            'patient_name',
            'doctor',
            'doctor_name',
            'time_slot',
            'slot_time',
            'status',
            'symptoms',
            'is_walk_in',
            'created_at',
        )
        read_only_fields = ('status', 'created_at')

    def get_doctor_name(self, obj):
        return f"Dr. {obj.doctor.user.username}"

    def get_patient_name(self, obj):
        return obj.patient.user.username

    def get_slot_time(self, obj):
        if obj.time_slot:
            return f"{obj.time_slot.start_time} - {obj.time_slot.end_time}"
        return 'Walk-in'