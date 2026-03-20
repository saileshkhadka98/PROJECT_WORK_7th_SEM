from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import TimeSlot, Appointment
from .serializers import TimeSlotSerializer, AppointmentSerializer
from accounts.models import Patient, Doctor


class AvailableSlotView(APIView):
    def get(self, request, doctor_id):
        slots = TimeSlot.objects.filter(
            doctor_id=doctor_id,
            is_booked=False
        )
        serializer = TimeSlotSerializer(slots, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class BookAppointmentView(APIView):
    def post(self, request):
        try:
            patient = request.user.patient_profile
        except Patient.DoesNotExist:
            return Response(
                {'error': 'Patient profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        time_slot_id = request.data.get('time_slot')
        try:
            time_slot = TimeSlot.objects.get(id=time_slot_id)
        except TimeSlot.DoesNotExist:
            return Response(
                {'error': 'Time slot not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        if time_slot.is_booked:
            return Response(
                {'error': 'Slot already booked'},
                status=status.HTTP_400_BAD_REQUEST
            )
        appointment = Appointment.objects.create(
            patient=patient,
            doctor=time_slot.doctor,
            time_slot=time_slot,
            symptoms=request.data.get('symptoms', ''),
            status='confirmed',
            is_walk_in=False
        )
        time_slot.is_booked = True
        time_slot.save()
        return Response(
            AppointmentSerializer(appointment).data,
            status=status.HTTP_201_CREATED
        )


class PatientAppointmentView(APIView):
    def get(self, request):
        try:
            patient = request.user.patient_profile
        except Patient.DoesNotExist:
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
    def get(self, request):
        try:
            doctor = request.user.doctor_profile
        except Doctor.DoesNotExist:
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
        return Response(
            {'message': 'Appointment cancelled successfully'},
            status=status.HTTP_200_OK
        )