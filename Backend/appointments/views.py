from datetime import date, datetime, timedelta

from django.conf import settings
from django.utils import timezone
from django.contrib.auth.models import User
from notifications.models import Notification
from notifications.utils import create_notification
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema, OpenApiExample, OpenApiParameter
from .models import TimeSlot, Appointment
from .serializers import TimeSlotSerializer, TimeSlotCreateSerializer, AppointmentSerializer, CreateSlotBlockSerializer
from django.contrib.auth import get_user_model
User = get_user_model()

from queues.models import Token
from queues.serializers import TokenSerializer
from queues.utils import calculate_priority_score, generate_token_number
from queues.views import broadcast_queue_update, broadcast_patient_notification

CHECK_IN_WINDOW_MINUTES = 30  # check-in allowed from 30 min before slot start


class AvailableSlotView(APIView):

    @extend_schema(
        tags=['Appointments'],
        summary='Get available slots',
        description='Returns all available future time slots for a specific doctor.',
        parameters=[
            OpenApiParameter(
                name='doctor_id',
                description='ID of the doctor',
                required=True,
                type=int,
                location=OpenApiParameter.PATH,
            )
        ],
        responses={200: TimeSlotSerializer(many=True)}
    )
    def get(self, request, doctor_id):
        today = date.today()
        slots = TimeSlot.objects.filter(
            doctor_id=doctor_id,
            is_booked=False,
            date__gte=today
        ).order_by('date', 'start_time')
        serializer = TimeSlotSerializer(slots, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class BookAppointmentView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Book appointment',
        description='Books an appointment for the authenticated patient and triggers notifications.',
        request=AppointmentSerializer,
        responses={
            201: AppointmentSerializer,
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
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
            time_slot = TimeSlot.objects.select_related('doctor__user').get(
                id=time_slot_id,
                is_booked=False,
                date__gte=date.today()
            )
        except TimeSlot.DoesNotExist:
            return Response(
                {'error': 'Time slot not available or already booked'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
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

            create_notification(
                user=patient.user,
                title="Appointment Confirmed",
                message=f"Your appointment with Dr. {time_slot.doctor.user.username} is confirmed."
            )

            create_notification(
                user=time_slot.doctor.user,
                title="New Booking",
                message=f"New appointment: {patient.user.username} has booked the {time_slot.start_time.strftime('%H:%M')} slot."
            )

            receptionists = User.objects.filter(role='receptionist')
            for staff in receptionists:
                create_notification(
                    user=staff,
                    title=" New Appointment",
                    message=f"Patient {patient.user.username} booked with Dr. {time_slot.doctor.user.username}."
                )

        except Exception as e:
            print(f"Booking Error: {e}")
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

    @extend_schema(
        tags=['Appointments'],
        summary='Get patient appointments',
        description='Returns all appointments for the authenticated patient.',
        responses={200: AppointmentSerializer(many=True)}
    )
    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        appointments = Appointment.objects.filter(patient=patient)\
            .select_related('doctor__user', 'time_slot')\
            .order_by('-created_at')
        serializer = AppointmentSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorAppointmentView(APIView):

    @extend_schema(
        tags=['Appointments'],
        summary='Get doctor appointments',
        description='Returns pending and confirmed appointments for the authenticated doctor.',
        responses={200: AppointmentSerializer(many=True)}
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
        ).select_related('patient__user', 'time_slot').order_by('time_slot__start_time')
        serializer = AppointmentSerializer(appointments, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CancelAppointmentView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Cancel appointment',
        description='Cancels a specific appointment and notifies the Doctor and Receptionists.',
        parameters=[
            OpenApiParameter(
                name='appointment_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the appointment'
            )
        ],
        responses={
            200: {'type': 'object', 'properties': {'message': {'type': 'string'}}},
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def put(self, request, appointment_id):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response({'error': 'Patient profile not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            appointment = Appointment.objects.get(id=appointment_id, patient=patient)
        except Appointment.DoesNotExist:
            return Response({'error': 'Appointment not found'}, status=status.HTTP_404_NOT_FOUND)

        if appointment.status == 'completed':
            return Response({'error': 'Cannot cancel completed appointment'}, status=status.HTTP_400_BAD_REQUEST)

        # 1. Update Appointment Status
        appointment.status = 'cancelled'
        appointment.save()

        # 2. Free up the time slot
        appointment.time_slot.is_booked = False
        appointment.time_slot.save()

        # 2b. If a queue token was already issued for this appointment (check-in), cancel it too
        linked_token = Token.objects.filter(appointment=appointment).exclude(
            status__in=['completed', 'cancelled']
        ).first()
        if linked_token:
            linked_token.status = 'cancelled'
            linked_token.save()
            broadcast_queue_update(linked_token.doctor)

        # 3. NOTIFY THE DOCTOR
        Notification.objects.create(
            user=appointment.doctor.user,
            title="❌ Appointment Cancelled",
            message=f"Patient {request.user.username} cancelled the {appointment.time_slot.start_time.strftime('%H:%M')} slot."
        )

        # 4. NOTIFY THE RECEPTIONISTS
        receptionists = User.objects.filter(role='receptionist')
        for staff in receptionists:
            Notification.objects.create(
                user=staff,
                title="🗑️ Appointment Canceled",
                message=f"Patient {request.user.username} canceled their slot with Dr. {appointment.doctor.user.username}."
            )

        return Response(
            {'message': 'Appointment cancelled successfully'},
            status=status.HTTP_200_OK
        )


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
        responses={
            201: TimeSlotSerializer,
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        },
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

        slot_date = request.data.get('date')
        start_time = request.data.get('start_time')
        end_time = request.data.get('end_time')

        if not slot_date or not start_time or not end_time:
            return Response(
                {'error': 'date, start_time, and end_time are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if end_time <= start_time:
            return Response(
                {'error': 'end_time must be after start_time'},
                status=status.HTTP_400_BAD_REQUEST
            )

        overlapping = TimeSlot.objects.filter(
            doctor=doctor,
            date=slot_date,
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
            date=slot_date,
            start_time=start_time,
            end_time=end_time,
            is_booked=False,
        )

        serializer = TimeSlotSerializer(slot)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
def _parse_time_str(value):
    """Accepts 'HH:MM' or 'HH:MM:SS' and returns a datetime.time object."""
    for fmt in ('%H:%M:%S', '%H:%M'):
        try:
            return datetime.strptime(value, fmt).time()
        except (ValueError, TypeError):
            continue
    raise ValueError(f"Invalid time format: {value}")


class CreateSlotBlockView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Generate a block of time slots',
        description='''
            Allows a doctor to auto-generate multiple consecutive TimeSlot
            records from a single time block (e.g. "Morning: 09:00-12:00"
            or "Evening: 16:00-19:00") split into fixed-duration slots
            (e.g. 15 minutes each).

            Accepts either a single `date` (YYYY-MM-DD) or a `dates` list
            for generating the same block across multiple days.

            Slots that would overlap with existing slots for that doctor
            and date are skipped automatically. Any trailing partial slot
            (smaller than slot_duration) at the end of the block is dropped.
        ''',
        request=CreateSlotBlockSerializer,
        responses={
            201: {
                'type': 'object',
                'properties': {
                    'created_count': {'type': 'integer'},
                    'slots': {'type': 'array', 'items': {'type': 'object'}},
                    'skipped': {'type': 'array', 'items': {'type': 'object'}},
                }
            },
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        },
        examples=[OpenApiExample(
            name='Morning block, single day',
            value={
                "date": "2026-06-15",
                "start_time": "09:00",
                "end_time": "12:00",
                "slot_duration": 15
            },
            request_only=True,
        ), OpenApiExample(
            name='Evening block, multiple days',
            value={
                "dates": ["2026-06-15", "2026-06-16", "2026-06-17"],
                "start_time": "16:00",
                "end_time": "19:00",
                "slot_duration": 20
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

        dates = request.data.get('dates')
        single_date = request.data.get('date')
        if single_date and not dates:
            dates = [single_date]

        start_time_str = request.data.get('start_time')
        end_time_str = request.data.get('end_time')
        slot_duration = request.data.get('slot_duration', 15)

        if not dates or not isinstance(dates, list) or len(dates) == 0:
            return Response(
                {'error': "Provide either 'date' (single) or 'dates' (list of YYYY-MM-DD strings)."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not start_time_str or not end_time_str:
            return Response(
                {'error': 'start_time and end_time are required (HH:MM).'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            slot_duration = int(slot_duration)
        except (TypeError, ValueError):
            return Response(
                {'error': 'slot_duration must be an integer number of minutes.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if slot_duration < 5 or slot_duration > 180:
            return Response(
                {'error': 'slot_duration must be between 5 and 180 minutes.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            block_start_t = _parse_time_str(start_time_str)
            block_end_t = _parse_time_str(end_time_str)
        except ValueError:
            return Response(
                {'error': 'start_time and end_time must be in HH:MM format (e.g. 09:00).'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if block_end_t <= block_start_t:
            return Response(
                {'error': 'end_time must be after start_time.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        created_slots = []
        skipped = []
        today = date.today()

        for date_str in dates:
            try:
                slot_date = datetime.strptime(str(date_str), '%Y-%m-%d').date()
            except ValueError:
                skipped.append({'date': str(date_str), 'reason': 'Invalid date format, expected YYYY-MM-DD.'})
                continue

            if slot_date < today:
                skipped.append({'date': str(date_str), 'reason': 'Date is in the past.'})
                continue

            block_end_dt = datetime.combine(slot_date, block_end_t)
            current = datetime.combine(slot_date, block_start_t)
            day_created = 0
            day_overlapped = 0

            while current + timedelta(minutes=slot_duration) <= block_end_dt:
                slot_start_time = current.time()
                slot_end_dt = current + timedelta(minutes=slot_duration)
                slot_end_time = slot_end_dt.time()

                overlap = TimeSlot.objects.filter(
                    doctor=doctor,
                    date=slot_date,
                    start_time__lt=slot_end_time,
                    end_time__gt=slot_start_time,
                ).exists()

                if overlap:
                    day_overlapped += 1
                else:
                    slot = TimeSlot.objects.create(
                        doctor=doctor,
                        date=slot_date,
                        start_time=slot_start_time,
                        end_time=slot_end_time,
                        is_booked=False,
                    )
                    created_slots.append(slot)
                    day_created += 1

                current = slot_end_dt

            if day_created == 0 and day_overlapped == 0:
                skipped.append({
                    'date': str(date_str),
                    'reason': 'Block too short for the chosen slot_duration — no slots generated.'
                })
            elif day_overlapped > 0:
                skipped.append({
                    'date': str(date_str),
                    'reason': f'{day_overlapped} slot(s) skipped due to overlap with existing slots.'
                })

        serializer = TimeSlotSerializer(created_slots, many=True)
        return Response(
            {
                'created_count': len(created_slots),
                'slots': serializer.data,
                'skipped': skipped,
            },
            status=status.HTTP_201_CREATED
        )    


class DeleteSlotView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Delete a time slot',
        description='''
            Allows a doctor to delete one of their own time slots.
            Only unbooked slots can be deleted.
            Booked slots cannot be deleted to protect existing appointments.
        ''',
        responses={
            200: 'Time slot deleted successfully',
            400: 'Cannot delete a booked slot',
            404: 'Time slot not found'
        }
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
        responses={200: AppointmentSerializer(many=True)}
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
        parameters=[
            OpenApiParameter(
                name='appointment_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the appointment'
            )
        ],
        responses={
            200: {'type': 'object', 'properties': {'message': {'type': 'string'}}},
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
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

        # If a queue token exists for this appointment, complete it too
        linked_token = Token.objects.filter(appointment=appointment).exclude(
            status__in=['completed', 'cancelled']
        ).first()
        if linked_token:
            linked_token.status = 'completed'
            linked_token.save()
            broadcast_queue_update(doctor)

        create_notification(
            user=appointment.patient.user,
            title="✅ Appointment Completed",
            message=f"Your visit with Dr. {request.user.username} is now complete."
        )
        return Response(
            {'message': 'Appointment completed successfully'},
            status=status.HTTP_200_OK
        )


class CheckInAppointmentView(APIView):
    @extend_schema(
        tags=['Appointments'],
        summary='Check in for an appointment',
        description='''
            Converts a confirmed appointment into a live queue token
            (urgency='appointment', weight=45 — between Emergency and Normal).
            Callable by the appointment's own patient or by a receptionist.
            Allowed from 30 minutes before the slot start time.
        ''',
        parameters=[
            OpenApiParameter(
                name='appointment_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the appointment'
            )
        ],
        responses={
            201: TokenSerializer,
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            403: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def post(self, request, appointment_id):
        is_receptionist = hasattr(request.user, 'receptionist_profile')
        is_patient = hasattr(request.user, 'patient_profile')

        if not (is_receptionist or is_patient):
            return Response(
                {'error': 'You do not have permission to check in this appointment'},
                status=status.HTTP_403_FORBIDDEN
            )

        query = Appointment.objects.select_related(
            'patient__user', 'doctor__user', 'doctor', 'time_slot'
        )

        try:
            if is_receptionist:
                appointment = query.get(id=appointment_id)
            else:
                appointment = query.get(id=appointment_id, patient=request.user.patient_profile)
        except Appointment.DoesNotExist:
            return Response({'error': 'Appointment not found'}, status=status.HTTP_404_NOT_FOUND)

        if appointment.status != 'confirmed':
            return Response(
                {'error': 'Only confirmed appointments can be checked in'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # --- Check-in time window ---
        slot = appointment.time_slot
        naive_start = datetime.combine(slot.date, slot.start_time)
        slot_start = timezone.make_aware(naive_start) if settings.USE_TZ else naive_start
        earliest_checkin = slot_start - timedelta(minutes=CHECK_IN_WINDOW_MINUTES)

        if timezone.now() < earliest_checkin:
            return Response(
                {
                    'error': (
                        f'Check-in opens {CHECK_IN_WINDOW_MINUTES} minutes before your '
                        f'appointment at {slot.start_time.strftime("%H:%M")}.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # --- Reuse or create the token ---
        # appointment is a OneToOneField on Token -> only one Token row per
        # appointment can ever exist, so a previously-cancelled token must be reused.
        existing_token = Token.objects.filter(appointment=appointment).first()

        if existing_token:
            if existing_token.status != 'cancelled':
                return Response(
                    {'error': 'You are already checked in for this appointment'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            token = existing_token
            token.token_number = generate_token_number(appointment.doctor)
            token.urgency = 'appointment'
            token.status = 'waiting'
            token.issued_at = timezone.now()
            token.fee_amount = appointment.doctor.consultation_fee
            token.fee_paid = False
            token.priority_score = calculate_priority_score(token)
            token.save()
        else:
            token = Token.objects.create(
                patient=appointment.patient,
                doctor=appointment.doctor,
                appointment=appointment,
                token_number=generate_token_number(appointment.doctor),
                urgency='appointment',
                status='waiting',
                fee_amount=appointment.doctor.consultation_fee,
                fee_paid=False,
            )
            token.priority_score = calculate_priority_score(token)
            token.save()

        broadcast_queue_update(appointment.doctor)
        broadcast_patient_notification(token)

        if appointment.patient and appointment.patient.user:
            create_notification(
                user=appointment.patient.user,
                title="Checked In",
                message=f"You're checked in. Your token number is {token.token_number}."
            )

        return Response(TokenSerializer(token).data, status=status.HTTP_201_CREATED)
    

class DeleteMultipleSlotsView(APIView):
    """
    Delete multiple time slots at once (used by Doctor Dashboard).
    """
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Appointments'],
        summary='Delete multiple time slots',
        description='Delete multiple unbooked slots belonging to the current doctor.',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'slot_ids': {
                        'type': 'array',
                        'items': {'type': 'integer'},
                        'example': [1, 5, 12]
                    }
                },
                'required': ['slot_ids']
            }
        },
        responses={
            200: {'type': 'object', 'properties': {
                'message': {'type': 'string'},
                'deleted_count': {'type': 'integer'}
            }},
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def post(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response({'error': 'Doctor profile not found'}, status=404)

        slot_ids = request.data.get('slot_ids', [])
        if not isinstance(slot_ids, list) or len(slot_ids) == 0:
            return Response({'error': 'slot_ids must be a non-empty list'}, status=400)

        slots_to_delete = TimeSlot.objects.filter(
            id__in=slot_ids,
            doctor=doctor,
            is_booked=False
        )

        count = slots_to_delete.count()

        if count == 0:
            return Response({'error': 'No valid slots found to delete'}, status=400)

        slots_to_delete.delete()

        return Response({
            'message': f'Successfully deleted {count} slot(s).',
            'deleted_count': count
        }, status=200)    