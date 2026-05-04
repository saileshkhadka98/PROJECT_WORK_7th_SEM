from apscheduler.schedulers.background import BackgroundScheduler
from django_apscheduler.jobstores import DjangoJobStore, register_events
from django.utils import timezone
from datetime import timedelta
from django.core.mail import send_mail
from .models import Appointment



# TASK 1: DAILY REMINDER (24 HOURS BEFORE APPOINTMENT)
# Runs once per day (morning)

def send_daily_reminders():
    now = timezone.now()
    tomorrow = now.date() + timedelta(days=1)

    daily_list = Appointment.objects.filter(
        time_slot__date=tomorrow,
        daily_reminder_sent=False
    )

    for appt in daily_list:
        try:
            send_mail(
                subject="Reminder: Appointment Tomorrow - Smart Clinic",
                message=f"Namaste {appt.patient.user.username},\n\nYour appointment is tomorrow at {appt.time_slot.start_time}.",
                from_email="noreply@smartclinic.com",
                recipient_list=[appt.patient.user.email],
            )
            appt.daily_reminder_sent = True
            appt.save()

            print(f"[DAILY] Sent reminder to {appt.patient.user.username}")

        except Exception as e:
            print(f"[DAILY ERROR]: {e}")



#  TASK 2: HOURLY REMINDER (1 HOUR BEFORE)
# Runs every 5 minutes

def send_hourly_reminders():
    now = timezone.now()
    today = now.date()
    one_hour_later = now + timedelta(hours=1)

    hourly_list = Appointment.objects.filter(
        time_slot__date=today,
        time_slot__start_time__lte=one_hour_later.time(),
        hourly_reminder_sent=False,
        daily_reminder_sent=True
    )

    for appt in hourly_list:
        try:
            send_mail(
                subject="Alert: Appointment in 1 Hour! - Smart Clinic",
                message=f"Namaste {appt.patient.user.username},\n\nYour appointment starts in about an hour at {appt.time_slot.start_time}.",
                from_email="noreply@smartclinic.com",
                recipient_list=[appt.patient.user.email],
            )
            appt.hourly_reminder_sent = True
            appt.save()

            print(f"[HOURLY] Sent alert to {appt.patient.user.username}")

        except Exception as e:
            print(f"[HOURLY ERROR]: {e}")



# TASK 3: DOCTOR DAILY AGENDA
# Runs once per day (morning)

def send_doctor_agenda():
    now = timezone.now()
    today = now.date()

    # Get appointments where agenda not sent yet
    unsent_appointments = Appointment.objects.filter(
        time_slot__date=today,
        doctor_agenda_sent=False
    )

    # Get unique doctors
    doctors_to_notify = unsent_appointments.values_list('doctor', flat=True).distinct()

    from accounts.models import Doctor  # Import here to avoid circular import

    for doctor_id in doctors_to_notify:
        doctor = Doctor.objects.get(id=doctor_id)

        # Get all appointments of that doctor today
        doc_today_list = Appointment.objects.filter(
            doctor=doctor,
            time_slot__date=today
        ).order_by('time_slot__start_time')

        # Build agenda text
        agenda_text = ""
        for a in doc_today_list:
            agenda_text += f"- {a.time_slot.start_time}: {a.patient.user.username}\n"

        try:
            send_mail(
                subject=f"Daily Agenda: {today} - Smart Clinic",
                message=f"Namaste Dr. {doctor.user.username},\n\nYou have {doc_today_list.count()} appointments today.\n\nSchedule:\n{agenda_text}",
                from_email="management@smartclinic.com",
                recipient_list=[doctor.user.email],
            )

            # Mark as sent
            doc_today_list.update(doctor_agenda_sent=True)

            print(f"[AGENDA] Sent to Dr. {doctor.user.username}")

        except Exception as e:
            print(f"[AGENDA ERROR]: {e}")



#  START SCHEDULER 

def start():
    scheduler = BackgroundScheduler()
    scheduler.add_jobstore(DjangoJobStore(), "default")

    # 🔹 Job 1: Daily reminder (runs every day at 6 AM)
    scheduler.add_job(
        send_daily_reminders,
        trigger='cron',
        hour=6,
        minute=0,
        name='daily_reminders',
        jobstore='default',
        replace_existing=True
    )

    # 🔹 Job 2: Hourly reminder (runs every 5 minutes)
    scheduler.add_job(
        send_hourly_reminders,
        trigger='interval',
        minutes=5,
        name='hourly_reminders',
        jobstore='default',
        replace_existing=True
    )

    # 🔹 Job 3: Doctor agenda (runs every day at 6 AM)
    scheduler.add_job(
        send_doctor_agenda,
        trigger='cron',
        hour=6,
        minute=0,
        name='doctor_agenda',
        jobstore='default',
        replace_existing=True
    )

    register_events(scheduler)
    scheduler.start()

    print(" Scheduler started (clean & optimized)")