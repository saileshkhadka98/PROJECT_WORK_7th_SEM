from django.db import models
from accounts.models import Patient, Doctor
from appointments.models import Appointment


class Prescription(models.Model):
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='prescriptions'
    )
    doctor = models.ForeignKey(
        Doctor,
        on_delete=models.CASCADE,
        related_name='prescriptions'
    )
    appointment = models.OneToOneField(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='prescription'
    )
    symptoms = models.TextField(blank=True)
    diagnosis = models.TextField()
    medicines = models.JSONField(default=list)
    instructions = models.TextField(blank=True)
    follow_up_date = models.DateField(null=True, blank=True)
    issued_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Prescription for {self.patient.user.username}"