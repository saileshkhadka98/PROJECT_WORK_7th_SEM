from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema  # ← NEW
from .models import Prescription
from .serializers import PrescriptionSerializer
from accounts.models import Doctor, Patient
from appointments.models import Appointment


class WritePrescriptionView(APIView):

    @extend_schema(  # ← NEW
        tags=['Medical'],
        summary='Write prescription',
        description='''
            Creates a digital prescription.
            Accepts either appointment_id or patient_id.
            Supports both appointment and walk-in patients with accounts.
        ''',
      request=PrescriptionSerializer,
    )

    def post(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        appointment_id = request.data.get('appointment', None)
        patient_id = request.data.get('patient', None)

        patient = None
        appointment = None

        if appointment_id:
            try:
                appointment = Appointment.objects.get(
                    id=appointment_id,
                    doctor=doctor
                )
                patient = appointment.patient
            except Appointment.DoesNotExist:
                return Response(
                    {'error': 'Appointment not found'},
                    status=status.HTTP_404_NOT_FOUND
                )
        elif patient_id:
            try:
                patient = Patient.objects.get(id=patient_id)
            except Patient.DoesNotExist:
                return Response(
                    {'error': 'Patient not found'},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            return Response(
                {'error': 'Appointment or patient required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if appointment and Prescription.objects.filter(
            appointment=appointment
        ).exists():
            return Response(
                {'error': 'Prescription already written'},
                status=status.HTTP_400_BAD_REQUEST
            )

        prescription = Prescription.objects.create(
            patient=patient,
            doctor=doctor,
            appointment=appointment,
            symptoms=request.data.get('symptoms', ''),
            diagnosis=request.data.get('diagnosis', ''),
            medicines=request.data.get('medicines', []),
            instructions=request.data.get('instructions', ''),
            follow_up_date=request.data.get('follow_up_date') or None,
        )

        if appointment:
            appointment.status = 'completed'
            appointment.save()

        serializer = PrescriptionSerializer(prescription)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class PatientPrescriptionView(APIView):

    @extend_schema(  # ← NEW
        tags=['Medical'],
        summary='Get patient prescriptions',
        description='Returns all prescriptions for the authenticated patient.',
    )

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

    @extend_schema(  # ← NEW
        tags=['Medical'],
        summary='Get doctor prescriptions',
        description='Returns all prescriptions written by the authenticated doctor.',
    )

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