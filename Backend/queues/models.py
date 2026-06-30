from django.db import models

from accounts.models import Patient, Doctor
from appointments.models import Appointment


class Token(models.Model):
    URGENCY_CHOICES = (
        ('emergency', 'Emergency'),
        ('appointment', 'Appointment'),
        ('normal', 'Normal'),
        ('routine', 'Routine'),
    )
    STATUS_CHOICES = (
        ('waiting', 'Waiting'),
        ('serving', 'Serving'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.CASCADE,
        related_name='tokens',
        null=True,
        blank=True,
    )
    guest_name = models.CharField(
        max_length=100, 
        blank=True,
        default=''
    )
    doctor = models.ForeignKey(
        Doctor,
        on_delete=models.CASCADE,
        related_name='tokens'
    )
    appointment = models.OneToOneField(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='token'
    )
    token_number = models.CharField(max_length=10)
    urgency = models.CharField(
        max_length=20,
        choices=URGENCY_CHOICES,
        default='normal'
    )
    priority_score = models.FloatField(default=0.0)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='waiting'
    )
    #is_appointment = models.BooleanField(default=False)
    issued_at = models.DateTimeField(auto_now_add=True)

    # --- ADDED: Payment tracking for this visit ---
    fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    fee_paid = models.BooleanField(default=False)

    def __str__(self):
        name= self.guest_name or (self.patient.user.username if self.patient else "Unknown")
        return f"{self.token_number} - {name} - {self.status}"
