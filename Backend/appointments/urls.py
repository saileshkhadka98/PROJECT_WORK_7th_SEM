from django.urls import path
from .views import (
    AvailableSlotView,
    BookAppointmentView,
    PatientAppointmentView,
    DoctorAppointmentView,
    CancelAppointmentView
)

urlpatterns = [
    path('slots/<int:doctor_id>/', AvailableSlotView.as_view(), name='available-slots'),
    path('book/', BookAppointmentView.as_view(), name='book-appointment'),
    path('patient-appointments/', PatientAppointmentView.as_view(), name='patient-appointments'),
    path('doctor-appointments/', DoctorAppointmentView.as_view(), name='doctor-appointments'),
    path('cancel/<int:appointment_id>/', CancelAppointmentView.as_view(), name='cancel-appointment'),
]
