from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema 
from .models import TimeSlot, Appointment
from .serializers import TimeSlotSerializer, AppointmentSerializer


class AvailableSlotView(APIView):

    @extend_schema(  # ← NEW
        tags=['Appointments'],
        summary='Get available slots',
        description='Returns all available time slots for a specific doctor.',
    )

    def get(self, request, doctor_id):
        slots = TimeSlot.objects.filter(
            doctor_id=doctor_id,
            is_booked=False
        )
        serializer = TimeSlotSerializer(slots, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class BookAppointmentView(APIView):

    @extend_schema(  # ← NEW
        tags=['Appointments'],
        summary='Book appointment',
        description='Books an appointment for the authenticated patient.',
        request=AppointmentSerializer,
    )

    def post(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        time_slot_id = request.data.get('time_slot')
        symptoms = request.data.get('symptoms', '')

        try:
            time_slot = TimeSlot.objects.get(
                id=time_slot_id,
                is_booked=False
            )
        except TimeSlot.DoesNotExist:
            return Response(
                {'error': 'Time slot not available or already booked'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Clean up any cancelled appointments for this time slot to prevent stale data
            Appointment.objects.filter(time_slot=time_slot, status='cancelled').delete()

            appointment = Appointment.objects.create(
                patient=patient,
                doctor=time_slot.doctor,
                time_slot=time_slot,
                symptoms=symptoms,
                status='confirmed',
                is_walk_in=False
            )
            time_slot.is_booked = True
            time_slot.save()
        except Exception as e:
            print(f"Booking Error: {e}") # Log the exact error for debugging
            return Response(
                {'error': 'Slot already booked by another patient'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = AppointmentSerializer(appointment)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class PatientAppointmentView(APIView):

    @extend_schema(  # ← NEW
        tags=['Appointments'],
        summary='Get patient appointments',
        description='Returns all appointments for the authenticated patient.',
    )

    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        appointments = Appointment.objects.filter(
            patient=patient
        ).order_by('-created_at')
        serializer = AppointmentSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorAppointmentView(APIView):

    @extend_schema(  # ← NEW
        tags=['Appointments'],
        summary='Get doctor appointments',
        description='Returns pending and confirmed appointments for the authenticated doctor.',
    )

    def get(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        appointments = Appointment.objects.filter(
            doctor=doctor,
            status__in=['pending', 'confirmed']
        ).order_by('time_slot__start_time')
        serializer = AppointmentSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CancelAppointmentView(APIView):

    @extend_schema(  # ← NEW
        tags=['Appointments'],
        summary='Cancel appointment',
        description='Cancels a specific appointment for the authenticated patient.',
    )

    def put(self, request, appointment_id):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            appointment = Appointment.objects.get(
                id=appointment_id,
                patient=patient
            )
        except Appointment.DoesNotExist:
            return Response(
                {'error': 'Appointment not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        if appointment.status == 'completed':
            return Response(
                {'error': 'Cannot cancel completed appointment'},
                status=status.HTTP_400_BAD_REQUEST
            )
        appointment.status = 'cancelled'
        appointment.save()

        # Free up the time slot for other patients
        appointment.time_slot.is_booked = False
        appointment.time_slot.save()

        return Response(
            {'message': 'Appointment cancelled successfully'},
            status=status.HTTP_200_OK
        )
