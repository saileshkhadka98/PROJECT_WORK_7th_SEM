from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver


class User(AbstractUser):
    ROLE_CHOICES = (
        ('patient', 'Patient'),
        ('doctor', 'Doctor'),
        ('receptionist', 'Receptionist'),
        ('admin', 'Admin'),
    )

    email = models.EmailField(unique=True)
    
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default='patient'
    )

    is_active = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.username} ({self.role})"


class Patient(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='patient_profile'
    )
    phone = models.CharField(max_length=15, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    blood_group = models.CharField(max_length=5, blank=True)

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.user.role != 'patient':
            raise ValidationError(
                f"User role must be 'patient', not '{self.user.role}'"
            )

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
    phone = models.CharField(max_length=15, blank=True)

    # --- ADDED: Consultation fee for this specific doctor ---
    consultation_fee = models.DecimalField(max_digits=10, decimal_places=2, default=500.00)

    #  NMC Registration Number
    nmc_registration_number = models.CharField(
        max_length=50,
        unique=True,
        blank=True,
        null=True,
        help_text="Nepal Medical Council Registration Number"
    )

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.user.role != 'doctor':
            raise ValidationError(
                f"User role must be 'doctor', not '{self.user.role}'"
            )

    def __str__(self):
        return f"Dr. {self.user.username} - {self.specialization}"


class Receptionist(models.Model):
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='receptionist_profile'
    )
    phone = models.CharField(max_length=15, blank=True)

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.user.role != 'receptionist':
            raise ValidationError(
                f"User role must be 'receptionist', not '{self.user.role}'"
            )

    def __str__(self):
        return f"{self.user.username} - Receptionist"


@receiver(post_save, sender=User)
def create_profile_and_send_email(sender, instance, created, **kwargs):
    if created:

        if instance.role in ['doctor', 'receptionist', 'admin']:
            instance.is_active = True
            # Use update to avoid re-triggering the signal
            User.objects.filter(pk=instance.pk).update(is_active=True)

        # 1. Create the specific profile based on role
        if instance.role == 'doctor':
            Doctor.objects.get_or_create(user=instance, defaults={'specialization': 'General Physician'})
        elif instance.role == 'receptionist':
            Receptionist.objects.get_or_create(user=instance)
        elif instance.role == 'patient':
            # ADD THIS: Ensures every registered patient gets a profile
            Patient.objects.get_or_create(user=instance)

        # 2. Trigger the Verification Email
        try:
            from .utils import send_verification_email
            send_verification_email(instance)
        except Exception as e:
            # Important for your Testing Phase (ending April 10)
            print(f"SMTP Error: Could not send email to {instance.email}. Error: {e}")