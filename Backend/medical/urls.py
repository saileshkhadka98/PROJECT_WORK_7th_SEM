from django.urls import path
from .views import WritePrescriptionView, UpdatePrescriptionView, PatientPrescriptionView, DoctorPrescriptionView, PatientVisitHistoryView, PrescriptionDetailView

urlpatterns = [
    path('prescriptions/<int:pk>/', PrescriptionDetailView.as_view(), name='prescription-detail'),
    path('write/', WritePrescriptionView.as_view(), name='write-prescription'),
    path('update/<int:prescription_id>/', UpdatePrescriptionView.as_view(), name='update-prescription'),
    path('patient-prescriptions/', PatientPrescriptionView.as_view(), name='patient-prescriptions'),
    path('doctor-prescriptions/', DoctorPrescriptionView.as_view(), name='doctor-prescriptions'),
    path('visit-history/', PatientVisitHistoryView.as_view(), name='visit-history'),
]
