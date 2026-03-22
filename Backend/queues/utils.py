from django.utils.timezone import now

URGENCY_WEIGHTS = {
    'emergency': 3,
    'normal': 2,
    'routine': 1
}


def calculate_priority_score(token):
    wait_time = (now() - token.issued_at).total_seconds() / 60
    urgency = URGENCY_WEIGHTS.get(token.urgency, 1)
    appointment_bonus = 1 if token.is_appointment else 0
    score = (wait_time * 0.4) + (urgency * 0.4) + (appointment_bonus * 0.2)
    return round(score, 2)


def calculate_ect(position, doctor):
    avg_time = doctor.avg_consultation_time
    return round(position * avg_time, 1)
