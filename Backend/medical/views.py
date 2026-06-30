from django.db import models
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema, OpenApiParameter
from notifications.utils import create_notification

from .models import Prescription
from queues.models import Token # Cross-app import for history
from .serializers import PrescriptionSerializer, UpdatePrescriptionRequestSerializer
from accounts.models import Patient
from appointments.models import Appointment
from payments.models import Payment

class PrescriptionDetailView(APIView):

    @extend_schema(
        tags=['Medical'],
        summary='Get single prescription detail',
        description='Allows staff and the specific patient/doctor to view a single prescription.',
        parameters=[
            OpenApiParameter(
                name='pk',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='Prescription ID'
            )
        ],
        responses={
            200: PrescriptionSerializer,
            403: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def get(self, request, pk):
        try:
            prescription = Prescription.objects.get(pk=pk)
            
            # Authorization logic: Allow if User is Staff/Receptionist OR the Owner
            user_role = getattr(request.user, 'role', '').lower()
            is_staff_access = request.user.is_staff or user_role == 'receptionist'
            is_owner = (prescription.patient.user == request.user or 
                        prescription.doctor.user == request.user)

            if not (is_staff_access or is_owner):
                return Response(
                    {'error': 'You do not have permission to view this medical record'}, 
                    status=status.HTTP_403_FORBIDDEN
                )

            serializer = PrescriptionSerializer(prescription)
            return Response(serializer.data)
        except Prescription.DoesNotExist:
            return Response(
                {'error': 'Prescription not found'}, 
                status=status.HTTP_404_NOT_FOUND
            )

class WritePrescriptionView(APIView):
    @extend_schema(
        tags=['Medical'],
        summary='Write prescription',
        description='''
            Creates a digital prescription.
            Accepts either appointment_id or patient_id.
            Supports both appointment and walk-in patients with accounts.
        ''',
        request=PrescriptionSerializer,
        responses={
            201: PrescriptionSerializer,
            400: {'type': 'object', 'properties': {'error': {'type': 'string'}}},
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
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
                # Updated: Now correctly fetches Quick-Registered or standard patients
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

            create_notification(
                user=appointment.patient.user, 
                title="💊 Prescription Issued",
                message=f"Dr. {request.user.username} has issued your prescription and completed the visit."
            )

        serializer = PrescriptionSerializer(prescription)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

class UpdatePrescriptionView(APIView):
    @extend_schema(
        tags=['Medical'],
        summary='Update existing prescription',
        description='''
            Updates an existing prescription by ID.
            Only the doctor who wrote the original prescription can update it.
        ''',
        parameters=[
            OpenApiParameter(
                name='prescription_id',
                type=int,
                location=OpenApiParameter.PATH,
                required=True,
                description='ID of the prescription to update'
            )
        ],
        request=UpdatePrescriptionRequestSerializer,
        responses={
            200: PrescriptionSerializer, 
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
    )
    def put(self, request, prescription_id):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            prescription = Prescription.objects.get(
                id=prescription_id,
                doctor=doctor
            )
        except Prescription.DoesNotExist:
            return Response(
                {'error': 'Prescription not found'},
                status=status.HTTP_404_NOT_FOUND
            )  

        # Update only provided fields
        prescription.symptoms = request.data.get('symptoms', prescription.symptoms)
        prescription.diagnosis = request.data.get('diagnosis', prescription.diagnosis)
        prescription.medicines = request.data.get('medicines', prescription.medicines)
        prescription.instructions = request.data.get('instructions', prescription.instructions)
        follow_up = request.data.get('follow_up_date', None)
        if follow_up is not None:
            prescription.follow_up_date = follow_up or None

        prescription.save()
        serializer = PrescriptionSerializer(prescription)
        return Response(serializer.data, status=status.HTTP_200_OK)  

class PatientPrescriptionView(APIView):
    @extend_schema(
        tags=['Medical'],
        summary='Get patient prescriptions',
        description='Returns all prescriptions for the authenticated patient.',
        responses={200: PrescriptionSerializer(many=True)}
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
        serializer = PrescriptionSerializer(prescriptions, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

class DoctorPrescriptionView(APIView):
    @extend_schema(
        tags=['Medical'],
        summary='Get doctor prescriptions',
        description='Returns all prescriptions written by the authenticated doctor.',
        parameters=[
            OpenApiParameter(name='date_from', type=str, description='Start date (YYYY-MM-DD)', required=False),
            OpenApiParameter(name='date_to', type=str, description='End date (YYYY-MM-DD)', required=False),
            OpenApiParameter(name='patient', type=str, description='Patient username search', required=False),
        ],
        responses={200: PrescriptionSerializer(many=True)}
    )
    def get(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        date_from = request.query_params.get('date_from', None)
        date_to = request.query_params.get('date_to', None)
        patient_username = request.query_params.get('patient', None)

        prescriptions = Prescription.objects.filter(doctor=doctor)
        if date_from:
            prescriptions = prescriptions.filter(issued_at__gte=date_from)
        if date_to:
            prescriptions = prescriptions.filter(issued_at__lte=date_to)
        if patient_username:
            prescriptions = prescriptions.filter(patient__user__username__icontains=patient_username)
        
        prescriptions = prescriptions.order_by('-issued_at')
        serializer = PrescriptionSerializer(prescriptions, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
    
class PatientVisitHistoryView(APIView):

    @extend_schema(
        tags=['Medical'],
        summary='Get patient visit history',
        description='''
            Returns visit history for tokens (queue visits):

            Includes:
            - Queue tokens
            - Appointment linkage
            - Prescription availability

            Behavior:
            - Patients → see their own history
            - Staff → can search all patients
        ''',
        parameters=[
            OpenApiParameter(
                name='search',
                type=str,
                required=False,
                description='Search by patient name or username (staff only)'
            )
        ],
        responses={
            200: {
                'type': 'array',
                'items': {
                    'type': 'object',
                    'properties': {
                        'id': {'type': 'integer'},
                        'date': {'type': 'string'},
                        'token_number': {'type': 'string'},
                        'patient_name': {'type': 'string'},
                        'patient_phone': {'type': 'string'},
                        'doctor': {'type': 'string'},
                        'fee': {'type': 'number'},
                        'paid': {'type': 'boolean'},
                        'status': {'type': 'string'},
                       'has_prescription': {'type': 'boolean'},
                        'prescription_id': {'type': 'integer'}
                    }
                }
            }
        }
    )

    def get(self, request):
        search_query = request.query_params.get('search', '')
        user_role = getattr(request.user, 'role', '').lower()
        is_privileged = request.user.is_staff or user_role == 'receptionist'

        # Get tokens based on privileges and search
        if is_privileged:
            tokens = Token.objects.filter(
                models.Q(guest_name__icontains=search_query) |
                models.Q(patient__user__username__icontains=search_query)
            ) if search_query else Token.objects.all()
        else:
            patient_profile = getattr(request.user, 'patient_profile', None)
            tokens = Token.objects.filter(patient=patient_profile) if patient_profile else Token.objects.none()

        # Prefetch related data for tokens to avoid N+1 queries
        tokens = tokens.select_related('doctor__user', 'patient__user', 'appointment').order_by('-issued_at')

        history = []

        # Process tokens
        for t in tokens:
            rx = None
            # Fix: Try Appointment match first[cite: 3]
            if t.appointment:
                rx = Prescription.objects.filter(appointment=t.appointment).first()

            # Fix: Match Walk-in/QuickReg only if patient profile exists[cite: 3]
            # This prevents the "ID 9" bug for empty guest profiles.
            if not rx and t.patient:
                rx = Prescription.objects.filter(
                    patient=t.patient,
                    doctor=t.doctor,
                    appointment__isnull=True,
                    issued_at__date=t.issued_at.date()
                ).first()

            p_phone = getattr(t.patient, 'phone', getattr(t.patient, 'phone_number', "N/A")) if t.patient else "N/A"

            history.append({
                'id': t.id,  # Use original token ID
                'date': t.issued_at.date(),
                'token_number': t.token_number,
                'patient_name': t.guest_name or (t.patient.user.username if t.patient else "Guest"),
                'patient_phone': p_phone,
                'doctor': f"Dr. {t.doctor.user.username}",
                'fee': t.fee_amount,
                'paid': t.fee_paid,
                'status': t.status,
                'has_prescription': rx is not None,
                'prescription_id': rx.id if rx else None
            })

        # Sort history by date descending (most recent first)
        history.sort(key=lambda x: x['date'], reverse=True)

        return Response(history, status=status.HTTP_200_OK)