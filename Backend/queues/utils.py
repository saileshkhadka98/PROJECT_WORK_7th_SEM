from django.utils.timezone import now
from accounts.models import Doctor


URGENCY_WEIGHTS = {
    'emergency': 3,
    'normal': 2,
    'routine': 1,
}


def calculate_priority_score(token):
    wait_time = (now() - token.issued_at).total_seconds() / 60
    urgency = URGENCY_WEIGHTS[token.urgency]
    appointment_bonus = 1 if token.is_appointment else 0
    score = (wait_time * 0.4) + (urgency * 0.4) + (appointment_bonus * 0.2)
    return round(score, 2)


def calculate_ect(position, doctor):
    avg_time = doctor.avg_consultation_time
    active_doctors = Doctor.objects.filter(
        is_available=True
    ).count()
    if active_doctors == 0:
        active_doctors = 1
    ect = (position * avg_time) / active_doctors
    return round(ect, 1)
