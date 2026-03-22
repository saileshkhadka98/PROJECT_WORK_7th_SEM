from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils.timezone import now
from .models import Token
from .serializers import TokenSerializer
from .utils import calculate_priority_score
from accounts.models import Doctor
from appointments.models import Appointment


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
        appointment_id = request.data.get('appointment', None)

        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )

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
            status='waiting'
        ).order_by('-priority_score')

        for token in tokens:
            token.priority_score = calculate_priority_score(token)
            token.save()

        tokens = Token.objects.filter(
            doctor=doctor,
            status='waiting'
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
            serializer = TokenSerializer(next_token)
            return Response(
                serializer.data,
                status=status.HTTP_200_OK
            )
        return Response(
            {'message': 'No patients in queue'},
            status=status.HTTP_200_OK
        )


class CancelTokenView(APIView):
    def put(self, request, token_id):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        try:
            token = Token.objects.get(
                id=token_id,
                patient=patient
            )
        except Token.DoesNotExist:
            return Response(
                {'error': 'Token not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        if token.status == 'completed':
            return Response(
                {'error': 'Cannot cancel completed token'},
                status=status.HTTP_400_BAD_REQUEST
            )
        token.status = 'cancelled'
        token.save()
        return Response(
            {'message': 'Token cancelled successfully'},
            status=status.HTTP_200_OK
        )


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
            status='waiting'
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
