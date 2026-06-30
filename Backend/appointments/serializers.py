from rest_framework import serializers
from .models import TimeSlot, Appointment
from queues.models import Token
from queues.serializers import TokenSerializer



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

class CreateSlotBlockSerializer(serializers.Serializer):
    """
    Used for documentation only (drf-spectacular) — view parses request.data manually.
    """
    date = serializers.DateField(
        required=False,
        help_text="Single date YYYY-MM-DD. Use this OR 'dates'."
    )
    dates = serializers.ListField(
        child=serializers.DateField(),
        required=False,
        help_text="List of dates YYYY-MM-DD, to generate the same block on multiple days."
    )
    start_time = serializers.CharField(
        required=True,
        help_text="Block start time, HH:MM (e.g. '09:00')"
    )
    end_time = serializers.CharField(
        required=True,
        help_text="Block end time, HH:MM (e.g. '12:00')"
    )
    slot_duration = serializers.IntegerField(
        required=True,
        min_value=5,
        max_value=180,
        help_text="Duration of each generated slot, in minutes (e.g. 15, 20, 30)"
    )        


class AppointmentSerializer(serializers.ModelSerializer):
    doctor_name = serializers.SerializerMethodField()
    patient_name = serializers.SerializerMethodField()
    slot_time = serializers.SerializerMethodField()
    slot_date = serializers.SerializerMethodField()
    queue_token = serializers.SerializerMethodField()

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
            'queue_token',
        )
        read_only_fields = ('status', 'created_at')

    def validate(self, data):
        time_slot = data.get('time_slot')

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

    def get_queue_token(self, obj):
        """
        Returns the active queue token for this appointment, if the patient
        has checked in and the token is still waiting/serving. Otherwise None.
        """
        try:
            token = obj.token
        except Token.DoesNotExist:
            return None
        if token.status in ('waiting', 'serving'):
            return TokenSerializer(token).data
        return None