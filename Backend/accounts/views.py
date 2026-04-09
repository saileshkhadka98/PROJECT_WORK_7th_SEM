from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from drf_spectacular.utils import extend_schema, OpenApiParameter
from .serializers import RegisterSerializer, DoctorSerializer, LoginSerializer
from .models import Patient, Doctor


class RegisterView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Register new patient',
        description='Creates a new patient account. Only patient role is allowed.',
        request=RegisterSerializer,
    )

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

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Login user',
        description='Authenticates user and returns JWT access and refresh tokens.',
        request= LoginSerializer,
    )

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

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Get current user',
        description='Returns authenticated user profile information.',
    )

    def get(self, request):
        user = request.user
        return Response({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
        }, status=status.HTTP_200_OK)


class DoctorListView(APIView):

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='List all doctors',
        description='Returns a list of all doctors with their details.',
    )

    def get(self, request):
        doctors = Doctor.objects.all()
        serializer = DoctorSerializer(doctors, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorDetailView(APIView):

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Get doctor detail',
        description='Returns details of a specific doctor by ID.',
    )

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

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Update doctor availability',
        description='Allows doctor to toggle their availability status.',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'is_available': {'type': 'boolean'}
                },
                'required': ['is_available']
            }
      }     
    )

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

    @extend_schema(  # ← NEW
        tags=['Authentication'],
        summary='Search patient by username',
        description='Searches for a registered patient by username.',
        parameters=[
            OpenApiParameter(
                name='username',
                description='Patient username to search',
                required=True,
                type=str,
            )
        ]
    )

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