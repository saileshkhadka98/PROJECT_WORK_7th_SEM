from rest_framework import status
from rest_framework.response import Response
from django.utils.text import slugify
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate, get_user_model
from drf_spectacular.utils import extend_schema, OpenApiParameter

# Local project imports
from .serializers import RegisterSerializer, DoctorSerializer, LoginSerializer
from .models import Patient, Doctor
from .tokens import account_activation_token

# Django utilities for Emails and Password Resets
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode 
from django.core.mail import send_mail
from django.conf import settings 

User = get_user_model()

class RegisterView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=['Authentication'],
        summary='Register new patient',
        description='Creates a new inactive patient account. Verification email is sent automatically.',
        request=RegisterSerializer,
        responses={
            201: {
                'type': 'object',
                'properties': {
                    'message': {'type': 'string'},
                    'username': {'type': 'string'},
                    'role': {'type': 'string'},
                    'user_id': {'type': 'integer'},
                }
            },
            400: {'type': 'object'},
            403: {'type': 'object'}
        }
    )

    def post(self, request):
        # 1. Role Check
        if request.data.get('role', 'patient') != 'patient':
            return Response(
                {'error': 'Only patients can self-register.'},
                status=status.HTTP_403_FORBIDDEN
            )
            
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            # 2. This triggers the Signal in models.py (Profile creation + Email)
            user = serializer.save()
            
            # 3. Return a success message WITHOUT tokens
            return Response({
                'message': 'Registration successful. Please check your email to verify your account.',
                'username': user.username,
                'role': user.role,
                'user_id': user.id,
            }, status=status.HTTP_201_CREATED)
            
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=['Authentication'],
        summary='Login user',
        description='Authenticates user and returns JWT access and refresh tokens.',
        request=LoginSerializer,
        responses={
            200: {
                'type': 'object',
                'properties': {
                    'message': {'type': 'string'},
                    'username': {'type': 'string'},
                    'role': {'type': 'string'},
                    'user_id': {'type': 'integer'},
                    'access': {'type': 'string'},
                    'refresh': {'type': 'string'},
              }
            },
            401: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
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
                'user_id': user.id,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }, status=status.HTTP_200_OK)
        return Response(
            {'error': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Authentication'],
        summary='Get current user',
        description='Returns authenticated user profile information with role-specific details.',
        responses={
            200: {
                'type': 'object',
                'properties': {
                    'id': {'type': 'integer'},
                    'username': {'type': 'string'},
                    'email': {'type': 'string'},
                    'role': {'type': 'string'},
                    'nmc_registration_number': {'type': 'string', 'nullable': True},
                    'specialization': {'type': 'string', 'nullable': True},
                    # ... other fields
                }
            }
        }
    )  

    def get(self, request):
        user = request.user
        data = {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
        }

        # extra fields for Doctor
        if user.role == 'doctor':
            try:
                doctor = user.doctor_profile
                data.update({
                    'nmc_registration_number': doctor.nmc_registration_number,
                    'specialization': doctor.specialization,
                    'phone': doctor.phone,
                    'room_number': doctor.room_number,
                    'is_available': doctor.is_available,
                    'consultation_fee': str(doctor.consultation_fee),
                })
            except Doctor.DoesNotExist:
                pass  # No doctor profile linked

        return Response(data, status=status.HTTP_200_OK)


class DoctorListView(APIView):

    @extend_schema(
        tags=['Authentication'],
        summary='List all doctors',
        description='Returns a list of all doctors.',
        responses=DoctorSerializer(many=True)
    )

    def get(self, request):
        doctors = Doctor.objects.all()
        serializer = DoctorSerializer(doctors, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorDetailView(APIView):

    @extend_schema(
        tags=['Authentication'],
        summary='Get doctor detail',
        description='Returns details of a specific doctor by ID.',
        responses={
            200: DoctorSerializer,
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
        serializer = DoctorSerializer(doctor)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DoctorAvailabilityView(APIView):

    @extend_schema(  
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

    @extend_schema(
        tags=['Authentication'],
        summary='Search patient by username',
        description='Search for a patient using username query parameter.',
        parameters=[
            OpenApiParameter(
                name='username',
                description='Exact username of patient',
                required=True,
                type=str,
            )
        ],
        responses={
            200: {
                'type': 'object',
                'properties': {
                    'id': {'type': 'integer'},
                    'username': {'type': 'string'},
                }
            },
            404: {'type': 'object', 'properties': {'error': {'type': 'string'}}}
        }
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
        
class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=['Authentication'],
        summary='Verify email token',
        description='Activates the user account using the uid and token sent via email.',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'uid': {'type': 'string'},
                    'token': {'type': 'string'}
                },
                'required': ['uid', 'token']
            }
        }
    )
    def post(self, request):
        uidb64 = request.data.get('uid')
        token = request.data.get('token')

        if not uidb64 or not token:
            return Response({"error": "uid and token are required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            uid = urlsafe_base64_decode(uidb64).decode()
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if user is not None and account_activation_token.check_token(user, token):
            user.is_active = True
            user.save()
            return Response({'message': 'Email verified successfully!'}, status=status.HTTP_200_OK)
        
        return Response({"error": "The link is invalid or has expired."}, status=status.HTTP_400_BAD_REQUEST)    

# 1. View to request the reset link
class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=['Authentication'],
        summary='Request password reset',
        description='Sends a password reset link to the user email.',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'email': {'type': 'string', 'format': 'email'}
                },
                'required': ['email']
            }
        },
        responses={200: {'type': 'object', 'properties': {'message': {'type': 'string'}}}}
    )

    def post(self, request):
        email = request.data.get('email')
        user = User.objects.filter(email=email).first()
        
        if user:
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            
            # This link points to your Vite/React frontend
            reset_url = f"http://localhost:5173/password-reset-confirm/{uid}/{token}/"
            
            send_mail(
                'Password Reset Request',
                f'Hi {user.username}, click the link below to reset your password:\n\n{reset_url}',
                settings.EMAIL_HOST_USER,
                [user.email],
                fail_silently=False,
            )
        
        # Always return 200 for security so hackers don't know who has an account
        return Response({'message': 'If an account exists, a reset link has been sent.'}, status=status.HTTP_200_OK)

# 2. View to set the new password
class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        tags=['Authentication'],
        summary='Confirm password reset',
        description='Sets the new password for the user using the uid and token.',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'uid': {'type': 'string'},
                    'token': {'type': 'string'},
                    'new_password': {'type': 'string'}
                },
                'required': ['uid', 'token', 'new_password']
            }
        },
        responses={200: {'type': 'object', 'properties': {'message': {'type': 'string'}}}}
    )
    def post(self, request):
        uidb64 = request.data.get('uid')
        token = request.data.get('token')
        new_password = request.data.get('new_password')

        try:
            uid = urlsafe_base64_decode(uidb64).decode()
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        if user is not None and default_token_generator.check_token(user, token):
            user.set_password(new_password)
            user.save()
            return Response({'message': 'Password reset successful!'}, status=status.HTTP_200_OK)
        
        return Response({'error': 'Invalid or expired link.'}, status=status.HTTP_400_BAD_REQUEST)
    
    
class QuickRegisterPatientView(APIView):
    permission_classes = [AllowAny]
    @extend_schema(
        tags=['Authentication'], 
        summary='Quick register walk-in patient',
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'name': {'type': 'string'},
                    'phone': {'type': 'string'}
                },
                'required': ['name', 'phone']
            }
        },
        responses={201: {'type': 'object', 'properties': {
            'patient_id': {'type': 'integer'},
            'username': {'type': 'string'},
            'message': {'type': 'string'}
        }}}
    )
    def post(self, request):
        name = request.data.get('name')
        phone = request.data.get('phone')
        
        if not name or not phone:
            return Response({'error': 'Name and phone are required'}, status=400)

        # 1. Create a clean username (e.g., "Sailesh Khadka" -> "sailesh-khadka")
        base_username = slugify(name)
        username = base_username

        # 2. Ensure uniqueness: if "sailesh-khadka" exists, try "sailesh-khadka1"
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1
        
        # 3. Create the User object
        # Using a default password for walk-ins
        user = User.objects.create_user(
            username=username, 
            email=f"{username}@clinic.internal",
            password="TempPass123!", 
            role='patient', 
            is_active=True
        )
        
        # 4. Update the Patient Profile (Assumes a signal creates the profile)
        patient = user.patient_profile
        patient.phone = phone
        patient.save()
        
        return Response({
            'patient_id': patient.id, 
            'username': username,
            'message': 'Patient registered successfully'
        }, status=201)