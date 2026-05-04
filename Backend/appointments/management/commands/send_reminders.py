from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.utils import timezone
from appointments.models import Appointment
from datetime import timedelta

class Command(BaseCommand):
    help = 'Sends email reminders to patients for tomorrow\'s appointments'

    def handle(self, *args, **kwargs):
        # 1. Define "Tomorrow" (April 29, 2026)
        tomorrow = timezone.now().date() + timedelta(days=1)
        
        # 2. Filter using the correct field 'time_slot'
        upcoming_appointments = Appointment.objects.filter(
            time_slot__date=tomorrow
        )

        if not upcoming_appointments.exists():
            self.stdout.write(self.style.WARNING(f"No appointments found for {tomorrow}."))
            return

        for appt in upcoming_appointments:
            try:
                # 3. Access data through the 'user' relationship
                patient_name = appt.patient.user.username
                patient_email = appt.patient.user.email
                doctor_name = appt.doctor.user.username
                start_time = appt.time_slot.start_time

                # 4. Construct and send the email
                send_mail(
                    subject="Smart Clinic Appointment Reminder",
                    message=(
                        f"Namaste {patient_name},\n\n"
                        f"This is a reminder for your appointment tomorrow ({tomorrow}).\n"
                        f"Time: {start_time}\n"
                        f"Doctor: Dr. {doctor_name}\n\n"
                        "Please arrive 10 minutes early. If you need to reschedule, please contact the clinic.\n\n"
                        "Regards,\nSmart Clinic Team"
                    ),
                    from_email="noreply@smartclinic.com",
                    recipient_list=[patient_email],
                    fail_silently=False,
                )
                
                self.stdout.write(
                    self.style.SUCCESS(f"Successfully sent reminder to {patient_name} ({patient_email})")
                )

            except AttributeError:
                self.stdout.write(
                    self.style.ERROR(f"Data error: Check if appointment {appt.id} has a valid user and email.")
                )
            except Exception as e:
                self.stdout.write(
                    self.style.ERROR(f"Failed to send email to {appt.patient.user.username}: {str(e)}")
                )