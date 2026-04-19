from django.urls import path
from .views import WritePrescriptionView, UpdatePrescriptionView, PatientPrescriptionView, DoctorPrescriptionView

urlpatterns = [
    path('write/', WritePrescriptionView.as_view(), name='write-prescription'),
    path('update/<int:prescription_id>/', UpdatePrescriptionView.as_view(), name='update-prescription'),
    path('patient-prescriptions/', PatientPrescriptionView.as_view(), name='patient-prescriptions'),
    path('doctor-prescriptions/', DoctorPrescriptionView.as_view(), name='doctor-prescriptions'),
]
