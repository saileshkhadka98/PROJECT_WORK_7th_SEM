from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, OpenApiExample
from .models import TimeSlot, Appointment
from .serializers import TimeSlotSerializer, TimeSlotCreateSerializer , AppointmentSerializer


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
    

# ─── NEW VIEWS ────────────────────────────────────────────────────────────────

class DoctorSlotListView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Get doctor own time slots',
        description='''
            Returns all time slots created by the authenticated doctor,
            ordered by date and start time.
            Shows both booked and unbooked slots.
        ''',
        responses={200: TimeSlotSerializer(many=True)},
    )
    def get(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        slots = TimeSlot.objects.filter(
            doctor=doctor
        ).order_by('date', 'start_time')
        serializer = TimeSlotSerializer(slots, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CreateSlotView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Create a time slot',
        description='''
            Allows a doctor to create a new time slot for appointments.
            Fields required: date (YYYY-MM-DD), start_time (HH:MM), end_time (HH:MM).
            Validates that end_time is after start_time.
            Prevents overlapping slots for the same doctor on the same date.
        ''',
        request=TimeSlotCreateSerializer,
        responses={201: TimeSlotSerializer, 400: 'Bad Request'},
        examples=[OpenApiExample(
            name='Create Slot Example',
            value={
                "date": "2026-04-25",
                "start_time": "09:30",
                "end_time": "10:00"
            },
            request_only=True,
        )]
    )
    def post(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        date = request.data.get('date')
        start_time = request.data.get('start_time')
        end_time = request.data.get('end_time')

        # Validate required fields
        if not date or not start_time or not end_time:
            return Response(
                {'error': 'date, start_time, and end_time are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate end_time > start_time
        if end_time <= start_time:
            return Response(
                {'error': 'end_time must be after start_time'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check for overlapping slots
        overlapping = TimeSlot.objects.filter(
            doctor=doctor,
            date=date,
            start_time__lt=end_time,
            end_time__gt=start_time,
        ).exists()

        if overlapping:
            return Response(
                {'error': 'This time slot overlaps with an existing slot'},
                status=status.HTTP_400_BAD_REQUEST
            )

        slot = TimeSlot.objects.create(
            doctor=doctor,
            date=date,
            start_time=start_time,
            end_time=end_time,
            is_booked=False,
        )

        serializer = TimeSlotSerializer(slot)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class DeleteSlotView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Delete a time slot',
        description='''
            Allows a doctor to delete one of their own time slots.
            Only unbooked slots can be deleted.
            Booked slots cannot be deleted to protect existing appointments.
        ''',
        responses={200: 'Time slot deleted successfully', 400: 'Cannot delete a booked slot', 404: 'Time slot not found'},
    )
    def delete(self, request, slot_id):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            slot = TimeSlot.objects.get(
                id=slot_id,
                doctor=doctor
            )
        except TimeSlot.DoesNotExist:
            return Response(
                {'error': 'Time slot not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        if slot.is_booked:
            return Response(
                {'error': 'Cannot delete a booked slot. A patient has already booked this slot.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        slot.delete()
        return Response(
            {'message': 'Time slot deleted successfully'},
            status=status.HTTP_200_OK
        )    
    
class AllAppointmentsView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Get all appointments (Receptionist)',
        description='Returns all pending and confirmed appointments across all doctors. Receptionist only.',
    )
    def get(self, request):
        try:
            request.user.receptionist_profile
        except Exception:
            return Response(
                {'error': 'Receptionist profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        appointments = Appointment.objects.filter(
            status__in=['pending', 'confirmed']
        ).order_by('time_slot__date', 'time_slot__start_time')
        serializer = AppointmentSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)    


class CompleteAppointmentView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Complete an appointment',
        description='Allows a doctor to mark their confirmed appointment as completed without writing a prescription.',
    )
    def put(self, request, appointment_id):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            appointment = Appointment.objects.get(
                id=appointment_id,
                doctor=doctor
            )
        except Appointment.DoesNotExist:
            return Response(
                {'error': 'Appointment not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        if appointment.status != 'confirmed':
            return Response(
                {'error': 'Only confirmed appointments can be completed'},
                status=status.HTTP_400_BAD_REQUEST
            )
        appointment.status = 'completed'
        appointment.save()
        return Response(
            {'message': 'Appointment completed successfully'},
            status=status.HTTP_200_OK
        )