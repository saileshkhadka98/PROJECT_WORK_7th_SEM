from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    ROLE_CHOICES = (
        ('patient', 'Patient'),
        ('doctor', 'Doctor'),
        ('receptionist', 'Receptionist'),
        ('admin', 'Admin'),
    )
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default='patient'
    )

    def __str__(self):
        return f"{self.username} ({self.role})"
    
class Patient(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='patient_profile'
    )
    phone = models.CharField(max_length=15)
    date_of_birth = models.DateField(null=True, blank=True)
    blood_group = models.CharField(max_length=5, blank=True)

    def __str__(self):
        return f"{self.user.username} - Patient"


class Doctor(models.Model):
    DOCTOR_TYPE_CHOICES = (
        ('physician', 'Physician'),
        ('specialist', 'Specialist'),
    )
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='doctor_profile'
    )
    specialization = models.CharField(max_length=100)
    doctor_type = models.CharField(
        max_length=20,
        choices=DOCTOR_TYPE_CHOICES,
        default='physician'
    )
    avg_consultation_time = models.FloatField(default=10.0)
    room_number = models.CharField(max_length=10, blank=True)
    is_available = models.BooleanField(default=False)

    def __str__(self):
        return f"Dr. {self.user.username} - {self.specialization}"


class Receptionist(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='receptionist_profile'
    )
    phone = models.CharField(max_length=15)

    def __str__(self):
        return f"{self.user.username} - Receptionist"    