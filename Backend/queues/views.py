from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils.timezone import now
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from .models import Token
from .serializers import TokenSerializer
from .utils import calculate_priority_score, calculate_ect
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
            'is_appointment': token.is_appointment,
            'appointment_id': token.appointment.id if token.appointment else None,
        })
    return result


def broadcast_queue_update(doctor):
    channel_layer = get_channel_layer()
    queue_data = get_queue_data(doctor)
    async_to_sync(channel_layer.group_send)(
        f'queue_{doctor.id}',
        {
            'type': 'queue_update',
            'data': queue_data
        }
    )

# --- ADD THIS NEW FUNCTION HERE ---
def broadcast_patient_notification(token):
    """Notify specific patient that a token has been issued/updated"""
    if token.patient:
        channel_layer = get_channel_layer()
        patient_username = token.patient.user.username
        async_to_sync(channel_layer.group_send)(
            f"notify_{patient_username}",
            {
                "type": "token_notification", # Matches Consumer method
                "message": "TOKEN_ISSUED"
            }
        )    


class IssueTokenView(APIView):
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
        is_appointment = request.data.get('is_appointment', False)
        guest_name = request.data.get('guest_name', '')
        patient_id = request.data.get('patient', None)
        appointment_id = request.data.get('appointment', None)

        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        patient = None
        if patient_id:
            try:
                patient = Patient.objects.get(id=patient_id)
            except Patient.DoesNotExist:
                pass

        appointment = None
        if appointment_id:
            try:
                appointment = Appointment.objects.get(
                    id=appointment_id
                )
            except Appointment.DoesNotExist:
                pass

        today = now().date()
        last_token = Token.objects.filter(
            doctor=doctor,
            issued_at__date=today
        ).order_by('-id').first()

        try:
            last_number = int(
                last_token.token_number.split('-')[1]
            ) if last_token else 0
            token_number = f"T-{last_number + 1:03d}"
        except (ValueError, IndexError):
            token_number = "T-001"

        token = Token.objects.create(
            patient=patient,
            guest_name=guest_name,
            doctor=doctor,
            appointment=appointment,
            token_number=token_number,
            urgency=urgency,
            is_appointment=is_appointment,
            status='waiting',
        )
        token.priority_score = calculate_priority_score(token)
        token.save()

        broadcast_queue_update(doctor)
        broadcast_patient_notification(token) # Notify patient of new token

        serializer = TokenSerializer(token)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class QueueStatusView(APIView):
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
        current = Token.objects.filter(
            doctor=doctor,
            status='serving'
        ).first()
        if current:
            current.status = 'completed'
            current.save()

        next_token = Token.objects.filter(
            doctor=doctor,
            status='waiting'
        ).order_by('-priority_score').first()

        if next_token:
            next_token.status = 'serving'
            next_token.save()

            broadcast_queue_update(doctor)

            serializer = TokenSerializer(next_token)
            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )

        broadcast_queue_update(doctor)

        return Response(
            {'message': 'No patients in queue'},
            status=status.HTTP_200_OK
        )


class CancelTokenView(APIView):
    def put(self, request, token_id):
        # 1. Get the Token
        try:
            token = Token.objects.get(id=token_id)
        except Token.DoesNotExist:
            return Response({'error': 'Token not found'}, status=status.HTTP_404_NOT_FOUND)

        # 2. Check Permissions
        user = request.user
        is_receptionist = getattr(user, 'role', '') == 'receptionist'
        
        # Check if the user is the patient who owns the token
        is_owner = False
        if hasattr(user, 'patient_profile') and token.patient == user.patient_profile:
            is_owner = True

        # If neither a receptionist nor the owner, block them
        if not (is_receptionist or is_owner):
            return Response(
                {'error': 'You do not have permission to cancel this token'}, 
                status=status.HTTP_403_FORBIDDEN
            )

        # 3. Status Logic
        if token.status == 'completed':
            return Response({'error': 'Cannot cancel a completed token'}, status=status.HTTP_400_BAD_REQUEST)
        
        if token.status == 'cancelled':
            return Response({'message': 'Token is already cancelled'}, status=status.HTTP_200_OK)

        # 4. Perform Update
        token.status = 'cancelled'
        token.save()

        # 5. Broadcast (WebSocket)
        try:
            broadcast_queue_update(token.doctor)
        except NameError:
            pass # Handle if broadcast function isn't imported

        return Response({'message': 'Token cancelled successfully'}, status=status.HTTP_200_OK)


class PatientTokenView(APIView):
    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        token = Token.objects.filter(
            patient=patient,
            status__in=['waiting', 'serving']
        ).order_by('-issued_at').first()
        if token:
            serializer = TokenSerializer(token)
            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )
        return Response(
            {'message': 'No active token found'},
            status=status.HTTP_200_OK
        )
