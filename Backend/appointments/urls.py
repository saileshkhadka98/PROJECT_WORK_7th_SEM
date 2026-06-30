from django.urls import path
from .views import (
    AvailableSlotView,
    BookAppointmentView,
    PatientAppointmentView,
    DoctorAppointmentView,
    CancelAppointmentView,
    DoctorSlotListView,
    CreateSlotView,
    CreateSlotBlockView,
    DeleteSlotView,
    AllAppointmentsView,
    CompleteAppointmentView,
    CheckInAppointmentView,
    DeleteMultipleSlotsView,

)

urlpatterns = [
    path('slots/<int:doctor_id>/', AvailableSlotView.as_view(), name='available-slots'),
    path('book/', BookAppointmentView.as_view(), name='book-appointment'),
    path('patient-appointments/', PatientAppointmentView.as_view(), name='patient-appointments'),
    path('doctor-appointments/', DoctorAppointmentView.as_view(), name='doctor-appointments'),
    path('cancel/<int:appointment_id>/', CancelAppointmentView.as_view(), name='cancel-appointment'),
    path('my-slots/', DoctorSlotListView.as_view(), name='my-slots'),                   
    path('create-slot/', CreateSlotView.as_view(), name='create-slot'),  
    path('create-slot-block/', CreateSlotBlockView.as_view(), name='create-slot-block'),                
    path('delete-slot/<int:slot_id>/', DeleteSlotView.as_view(), name='delete-slot'),    
    path('all-appointments/', AllAppointmentsView.as_view(), name='all-appointments'),   
    path('complete/<int:appointment_id>/', CompleteAppointmentView.as_view(), name='complete-appointment'),
    path('check-in/<int:appointment_id>/', CheckInAppointmentView.as_view(), name='check-in-appointment'),
    path('delete-multiple-slots/', DeleteMultipleSlotsView.as_view(), name='delete-multiple-slots'),
]
