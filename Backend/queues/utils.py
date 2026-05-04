from django.utils.timezone import now


URGENCY_WEIGHTS = {
    'emergency': 60,
    'normal': 30,
    'routine': 0
}


def calculate_priority_score(token):
    wait_time = (now() - token.issued_at).total_seconds() / 60
    urgency = URGENCY_WEIGHTS.get(token.urgency, 0)
    score = (wait_time) + (urgency) 
    return round(score, 2)


def calculate_ect(position, doctor):
    avg_time = doctor.avg_consultation_time
    return round(position * avg_time, 1)


