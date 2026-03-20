from django.urls import path
from .views import RegisterView, LoginView, MeView, DoctorListView, DoctorDetailView, DoctorAvailabilityView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('me/', MeView.as_view(), name='me'),
    path('doctors-list/', DoctorListView.as_view(), name='doctors-list'),
    path('doctors-detail/<int:doctor_id>/', DoctorDetailView.as_view(), name='doctor-detail'),
    path('doctors-availability/', DoctorAvailabilityView.as_view(), name='doctor-availability'),

]



