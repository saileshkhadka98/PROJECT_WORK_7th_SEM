from django.urls import path
from .views import WritePrescriptionView, PatientPrescriptionView

urlpatterns = [
    path('write/', WritePrescriptionView.as_view(), name='write-prescription'),
    path('patient-prescriptions/', PatientPrescriptionView.as_view(), name='patient-prescriptions'),
]
