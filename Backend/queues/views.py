from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from notifications.utils import create_notification
from django.utils.timezone import now
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from drf_spectacular.utils import extend_schema, OpenApiParameter
from .models import Token
from .serializers import TokenSerializer, CallNextSerializer, TokenCreateSerializer
from .utils import calculate_priority_score, calculate_ect, generate_token_number
from accounts.models import Doctor, Patient
from appointments.models import Appointment


def get_queue_data(doctor):
    tokens = Token.objects.filter(
        doctor=doctor,
        status__in=['waiting', 'serving']
    ).order_by('-priority_score')

    for token in tokens:
        token.priority_score = calculate_priority_score(token)
        token.save()

    tokens = Token.objects.filter(
        doctor=doctor,
        status__in=['waiting', 'serving']
    ).order_by('-priority_score')

    result = []
    for index, token in enumerate(tokens):
        result.append({
            'id': token.id,
            'token_number': token.token_number,
            'patient_name': token.patient.user.username if token.patient else token.guest_name or 'Walk-in',
            'patient_id': token.patient.id if token.patient else None,
            'urgency': token.urgency,
            'priority_score': token.priority_score,
            'status': token.status,
            'ect_minutes': calculate_ect(index + 1, doctor),
            'appointment_id': token.appointment.id if token.appointment else None,
        })
    return result


def broadcast_queue_update(doctor):
    """Broadcast queue update to staff (receptionist/doctor)"""
    channel_layer = get_channel_layer()
    queue_data = get_queue_data(doctor)

    async_to_sync(channel_layer.group_send)(
        f"queue_{doctor.id}",
        {
            'type': 'queue_update',
            'data': queue_data
        }
    )


def broadcast_patient_notification(token):
    """Broadcast to patient only"""
    if not token.patient or not hasattr(token.patient, 'user'):
        return

    channel_layer = get_channel_layer()
    username = token.patient.user.username

    print(f"📢 Broadcasting patient notification to: notify_{username}")

    async_to_sync(channel_layer.group_send)(
        f"notify_{username}",
        {
            "type": "token_notification",
            "message": "REFRESH_DASHBOARD",
            "token_number": token.token_number,
            "status": token.status
        }
    )


class IssueTokenView(APIView):
    @extend_schema(
        tags=['Queue'],
        summary='Issue queue token',
        description='''
            Issues a new queue token for a patient.
            Automatically links token to patient account if username matches.
            Token numbers reset daily starting from T-001.
            Priority score: Score = Wait_Time + Urgency_Weight
            Emergency=60, Appointment=45, Normal=30, Routine=0
        ''',
        request=TokenCreateSerializer,
        responses={
            201: TokenSerializer,
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def post(self, request):
        try:
            request.user.receptionist_profile
        except Exception:
            return Response(
                {'error': 'Receptionist profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        doctor_id = request.data.get('doctor')
        urgency = request.data.get('urgency', 'normal')
        guest_name = request.data.get('guest_name', '')
        patient_id = request.data.get('patient', None)
        appointment_id = request.data.get('appointment', None)

        fee_paid = request.data.get('fee_paid', False)

        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        consultation_fee = doctor.consultation_fee

        patient = None
        if patient_id:
            try:
                patient = Patient.objects.get(id=patient_id)
            except Patient.DoesNotExist:
                pass

        appointment = None
        if appointment_id:
            try:
                appointment = Appointment.objects.get(id=appointment_id)
            except Appointment.DoesNotExist:
                pass

        # Guard: appointment is a OneToOneField on Token. If an active token
        # already exists for this appointment (e.g. patient self-checked-in),
        # creating another would raise IntegrityError.
        if appointment and Token.objects.filter(
            appointment=appointment
        ).exclude(status='cancelled').exists():
            return Response(
                {'error': 'A token already exists for this appointment'},
                status=status.HTTP_400_BAD_REQUEST
            )

        token_number = generate_token_number(doctor)

        token = Token.objects.create(
            patient=patient,
            guest_name=guest_name,
            doctor=doctor,
            appointment=appointment,
            token_number=token_number,
            urgency=urgency,
            status='waiting',
            fee_amount=consultation_fee,
            fee_paid=fee_paid
        )
        token.priority_score = calculate_priority_score(token)
        token.save()

        broadcast_queue_update(doctor)
        broadcast_patient_notification(token)

        if patient and patient.user:
            create_notification(
                user=patient.user,
                title="Token Issued",
                message=f"Your token {token_number} has been issued for Dr. {doctor.user.username}."
            )

        serializer = TokenSerializer(token)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class QueueStatusView(APIView):
    @extend_schema(
        tags=['Queue'],
        summary='Get queue status',
        description='Returns current queue for a doctor with priority scores and ECT.',
        parameters=[
            OpenApiParameter(
                name='doctor_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the doctor'
            )
        ],
        responses={
            200: TokenSerializer(many=True),
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def get(self, request, doctor_id):
        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        tokens = Token.objects.filter(
            doctor=doctor,
            status__in=['waiting', 'serving']
        ).order_by('-priority_score')

        for token in tokens:
            token.priority_score = calculate_priority_score(token)
            token.save()

        tokens = Token.objects.filter(
            doctor=doctor,
            status__in=['waiting', 'serving']
        ).order_by('-priority_score')

        serializer = TokenSerializer(tokens, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CallNextView(APIView):
    @extend_schema(
        tags=['Queue'],
        summary='Call next patient',
        description='Marks current serving token as completed and promotes next waiting token.',
        request=CallNextSerializer,
        responses={200: TokenSerializer}
    )
    def post(self, request):
        try:
            request.user.receptionist_profile
        except Exception:
            return Response(
                {'error': 'Receptionist profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        doctor_id = request.data.get('doctor')

        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        current = Token.objects.filter(doctor=doctor, status='serving').first()
        if current:
            current.status = 'completed'
            current.save()

            # If this token came from a booked appointment, close the appointment too
            if current.appointment:
                current.appointment.status = 'completed'
                current.appointment.save(update_fields=['status'])

            # This tells the finished patient to refresh and see they are done
            broadcast_patient_notification(current)

        next_token = Token.objects.filter(
            doctor=doctor,
            status='waiting'
        ).order_by('-priority_score').first()

        if next_token:
            next_token.status = 'serving'
            next_token.save()

            if next_token.status == "serving" and next_token.patient:
                create_notification(
                    next_token.patient.user,
                    "Your Turn",
                    f"Token {next_token.token_number} is now being served"
                )

            broadcast_patient_notification(next_token)
            broadcast_queue_update(doctor)
            serializer = TokenSerializer(next_token)
            return Response(serializer.data, status=status.HTTP_200_OK)

        broadcast_queue_update(doctor)
        return Response({'message': 'No patients in queue'}, status=status.HTTP_200_OK)


class CancelTokenView(APIView):
    @extend_schema(
        tags=['Queue'],
        summary='Cancel token',
        description='Cancels an active queue token for the authenticated patient.',
        parameters=[
            OpenApiParameter(
                name='token_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the token'
            )
        ],
        responses={
            200: {'type': 'object', 'properties': {'message': {'type': 'string'}}},
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            403: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def put(self, request, token_id):
        try:
            token = Token.objects.get(id=token_id)
        except Token.DoesNotExist:
            return Response({'error': 'Token not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_receptionist = hasattr(user, 'receptionist_profile')
        is_owner = hasattr(user, 'patient_profile') and token.patient == user.patient_profile

        if not (is_receptionist or is_owner):
            return Response(
                {'error': 'You do not have permission to cancel this token'},
                status=status.HTTP_403_FORBIDDEN
            )

        if token.status == 'completed':
            return Response({'error': 'Cannot cancel a completed token'}, status=status.HTTP_400_BAD_REQUEST)

        if token.status == 'cancelled':
            return Response({'message': 'Token is already cancelled'}, status=status.HTTP_200_OK)

        token.status = 'cancelled'
        token.save()

        try:
            broadcast_queue_update(token.doctor)
            broadcast_patient_notification(token)
        except Exception as e:
            print(f"Broadcast Error: {e}")

        return Response({'message': 'Token cancelled successfully'}, status=status.HTTP_200_OK)


class PatientTokenView(APIView):
    @extend_schema(
        tags=['Queue'],
        summary='Get patient active token',
        description='Returns the active queue token for the authenticated patient.',
        responses={200: TokenSerializer(many=True)}
    )
    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        tokens = Token.objects.filter(
            patient=patient,
            status__in=['waiting', 'serving']
        ).order_by('issued_at')

        if tokens:
            serializer = TokenSerializer(tokens, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)

        return Response([], status=status.HTTP_200_OK)