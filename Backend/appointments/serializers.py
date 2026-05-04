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

class TimeSlotCreateSerializer(serializers.ModelSerializer):
    """
    Serializer for creating time slots by doctors.
    """
    date = serializers.DateField(
        required=True,
        help_text="Date in YYYY-MM-DD format (e.g., 2026-04-25)"
    )

    start_time = serializers.CharField(
        required=True,
        help_text="Start time in HH:MM 24-hour format (e.g., 09:30)"
    )

    end_time = serializers.CharField(
        required=True,
        help_text="End time in HH:MM 24-hour format (e.g., 10:00). Must be after start_time."
    )

    class Meta:
        model = TimeSlot
        fields = ['date', 'start_time', 'end_time']      


class AppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.SerializerMethodField()
    patient_name = serializers.SerializerMethodField()
    slot_time = serializers.SerializerMethodField()
    slot_date = serializers.SerializerMethodField()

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
            'slot_date',
            'status',
            'symptoms',
            'is_walk_in',
            'created_at',
        )
        read_only_fields = ('status', 'created_at')

    # --- ADD THIS VALIDATION METHOD ---
    def validate(self, data):
        time_slot = data.get('time_slot')
        
        # If the slot is already booked and NOT cancelled, block the new booking
        if Appointment.objects.filter(time_slot=time_slot, status__in=['confirmed', 'pending']).exists():
            raise serializers.ValidationError({
                "time_slot": "This slot is currently occupied by an active appointment."
            })
        return data    

    def get_doctor_name(self, obj):
        return f"Dr. {obj.doctor.user.username}"

    def get_patient_name(self, obj):
        return obj.patient.user.username

    def get_slot_time(self, obj):
        if obj.time_slot:
            return f"{obj.time_slot.start_time} - {obj.time_slot.end_time}"
        return 'Walk-in'

    def get_slot_date(self, obj):
        if obj.time_slot:
            return obj.time_slot.date
        return 'Walk-in'