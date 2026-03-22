from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from .serializers import RegisterSerializer, DoctorSerializer
from .models import Patient, Doctor


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if request.data.get('role', 'patient') != 'patient':
            return Response(
                {'error': 'Only patients can self-register.'},
                status=status.HTTP_403_FORBIDDEN
            )
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            try:
                Patient.objects.create(
                    user=user,
                    phone=request.data.get('phone', '')
                )
            except Exception as e:
                print(f"Profile creation error: {e}")
            refresh = RefreshToken.for_user(user)
            return Response({
                'message': 'User registered successfully',
                'username': user.username,
                'role': user.role,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }, status=status.HTTP_201_CREATED)
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        if user:
            refresh = RefreshToken.for_user(user)
            return Response({
                'message': 'Login successful',
                'username': user.username,
                'role': user.role,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }, status=status.HTTP_200_OK)
        return Response(
            {'error': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )


class MeView(APIView):
    def get(self, request):
        user = request.user
        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
        }, status=status.HTTP_200_OK)


class DoctorListView(APIView):
    def get(self, request):
        doctors = Doctor.objects.all()
        serializer = DoctorSerializer(doctors, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorDetailView(APIView):
    def get(self, request, doctor_id):
        try:
            doctor = Doctor.objects.get(id=doctor_id)
        except Doctor.DoesNotExist:
            return Response(
                {'error': 'Doctor not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = DoctorSerializer(doctor)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorAvailabilityView(APIView):
    def put(self, request):
        try:
            doctor = request.user.doctor_profile
        except Exception:
            return Response(
                {'error': 'Doctor profile not found'},
                status=status.HTTP_404_NOT_FOUND
            )
        is_available = request.data.get('is_available')
        if is_available is None:
            return Response(
                {'error': 'is_available field required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        doctor.is_available = is_available
        doctor.save()
        return Response(
            {'message': 'Availability updated successfully',
             'is_available': doctor.is_available},
            status=status.HTTP_200_OK
        )


class PatientSearchView(APIView):
    def get(self, request):
        username = request.query_params.get('username')
        if not username:
            return Response(
                {'error': 'Username required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        try:
            patient = Patient.objects.get(
                user__username=username
            )
            return Response({
                'id': patient.id,
                'username': patient.user.username,
            }, status=status.HTTP_200_OK)
        except Patient.DoesNotExist:
            return Response(
                {'error': 'Patient not found'},
                status=status.HTTP_404_NOT_FOUND
            )