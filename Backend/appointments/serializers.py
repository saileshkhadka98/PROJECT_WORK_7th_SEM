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
    class Meta:
        model = Appointment
        fields = (
            'id',
            'patient',
            'doctor',
            'time_slot',
            'status',
            'symptoms',
            'is_walk_in',
            'created_at',
        )
        read_only_fields = ('status', 'created_at')


