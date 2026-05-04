from django.urls import path
from .views import  RegisterView, LoginView, MeView, DoctorListView, DoctorDetailView, DoctorAvailabilityView, PatientSearchView, VerifyEmailView, PasswordResetRequestView, PasswordResetConfirmView, QuickRegisterPatientView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('me/', MeView.as_view(), name='me'),
    path('doctors-list/', DoctorListView.as_view(), name='doctors-list'),
    path('doctors-detail/<int:doctor_id>/', DoctorDetailView.as_view(), name='doctor-detail'),
    path('doctor-availability/', DoctorAvailabilityView.as_view(), name='doctor-availability'),
    path('patient-search/', PatientSearchView.as_view(), name='patient-search'),
    path('verify-email/', VerifyEmailView.as_view(), name='verify-email'),
    path('password-reset-request/', PasswordResetRequestView.as_view(), name='password_reset_request'),
    path('password-reset-confirm/', PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('quick-register/', QuickRegisterPatientView.as_view(), name='quick-register'),

]



