from django.db.models.signals import post_save
from django.dispatch import receiver
from django.core.mail import send_mail
from .models import Appointment
from notifications.models import Notification # Import your Notification model

@receiver(post_save, sender=Appointment)
def send_instant_confirmation(sender, instance, created, **kwargs):
    if created: 
        try:
            patient_name = instance.patient.user.username
            patient_email = instance.patient.user.email
            doctor_user = instance.doctor.user # Get the User object of the doctor
            date = instance.time_slot.date
            time = instance.time_slot.start_time

            # 1. Send Email to Patient
            send_mail(
                subject="Appointment Booked Successfully - Smart Clinic",
                message=(
                    f"Namaste {patient_name},\n\n"
                    f"Your appointment has been successfully booked!\n\n"
                    f"Details:\n"
                    f"- Doctor: Dr. {doctor_user.username}\n"
                    f"- Date: {date}\n"
                    f"- Time: {time}\n\n"
                    "Thank you for choosing Smart Clinic."
                ),
                from_email="noreply@smartclinic.com",
                recipient_list=[patient_email],
                fail_silently=False,
            )
            print(f"Instant confirmation sent to {patient_email}")

            # 2. Create Notification for Doctor (This triggers the Real-time Bell)
            Notification.objects.create(
                user=doctor_user,
                message=f"New appointment booked: {patient_name} for {date} at {time}."
            )
            print(f"Real-time notification record created for Dr. {doctor_user.username}")

        except Exception as e:
            print(f"Failed to send instant confirmation or create notification: {e}")