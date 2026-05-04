import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from django.utils.timezone import now
from datetime import timedelta
from .models import Notification

# Silence the 'Run time missed' warnings in the terminal
logging.getLogger('apscheduler').setLevel(logging.ERROR)

scheduler = BackgroundScheduler()

def send_reminders_job():
    """Checks for upcoming appointments and sends notifications."""
    from appointments.models import Appointment
    
    current_time = now()
    upcoming_limit = current_time + timedelta(minutes=30)

    # Filtering via the related TimeSlot model using double underscores (__)
    upcoming_appointments = Appointment.objects.filter(
        time_slot__start_time__gte=current_time,
        time_slot__start_time__lte=upcoming_limit,
        hourly_reminder_sent=False
    )

    for appt in upcoming_appointments:
        create_notification(
            user=appt.patient.user,
            title="Appointment Reminder",
            message=f"You have an appointment with Dr. {appt.doctor.user.username} in 30 mins."
        )
        # Update the flag so reminders aren't duplicated
        appt.hourly_reminder_sent = True
        appt.save()

def start_scheduler():
    """Initializes and starts the background task runner."""
    if not scheduler.get_job('appointment_reminders'):
        scheduler.add_job(
            send_reminders_job,
            trigger=IntervalTrigger(minutes=1),
            id='appointment_reminders',
            replace_existing=True,
            # Provides 30 seconds of leeway to prevent "missed" warnings
            misfire_grace_time=30 
        )
    
    if not scheduler.running:
        scheduler.start()
        print("--- Scheduler Active: Monitoring Appointments (Clean Start) ---")

def create_notification(user, title, message):
    """Creates a Notification object, which triggers the WebSocket signal."""
    return Notification.objects.create(
        user=user,
        title=title,
        message=message
    )