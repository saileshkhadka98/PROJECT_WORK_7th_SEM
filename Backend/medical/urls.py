from django.urls import path
from .views import WritePrescriptionView, PatientPrescriptionView, DoctorPrescriptionView

urlpatterns = [
    path('write/', WritePrescriptionView.as_view(), name='write-prescription'),
    path('patient-prescriptions/', PatientPrescriptionView.as_view(), name='patient-prescriptions'),
    path('doctor-prescriptions/', DoctorPrescriptionView.as_view(), name='doctor-prescriptions'),
]
