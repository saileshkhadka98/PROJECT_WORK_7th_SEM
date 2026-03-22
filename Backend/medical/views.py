from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Prescription
from .serializers import PrescriptionSerializer
from accounts.models import Doctor
from appointments.models import Appointment


class WritePrescriptionView(APIView):
    def post(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        appointment_id = request.data.get('appointment')

        if not appointment_id:
            return Response(
                {'error': 'Appointment ID required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            appointment = Appointment.objects.get(
                id=appointment_id,
                doctor=doctor
            )
        except Appointment.DoesNotExist:
            return Response(
                {'error': 'Appointment not found or does not belong to you'},
                status=status.HTTP_404_NOT_FOUND
            )

        if Prescription.objects.filter(appointment=appointment).exists():
            return Response(
                {'error': 'Prescription already written for this appointment'},
                status=status.HTTP_400_BAD_REQUEST
            )

        prescription = Prescription.objects.create(
            patient=appointment.patient,
            doctor=doctor,
            appointment=appointment,
            symptoms=request.data.get('symptoms', ''),
            diagnosis=request.data.get('diagnosis', ''),
            medicines=request.data.get('medicines', []),
            instructions=request.data.get('instructions', ''),
            follow_up_date=request.data.get('follow_up_date') or None,
        )
        appointment.status = 'completed'
        appointment.save()

        serializer = PrescriptionSerializer(prescription)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class PatientPrescriptionView(APIView):
    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Exception:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        prescriptions = Prescription.objects.filter(
            patient=patient
        ).order_by('-issued_at')
        serializer = PrescriptionSerializer(
            prescriptions,
            many=True
        )
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorPrescriptionView(APIView):
    def get(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        prescriptions = Prescription.objects.filter(
            doctor=doctor
        ).order_by('-issued_at')
        serializer = PrescriptionSerializer(
            prescriptions,
            many=True
        )
        return Response(serializer.data, status=status.HTTP_200_OK)
