from django.utils.timezone import now
from .models import Token


URGENCY_WEIGHTS = {
    'emergency': 60,
    'appointment': 45,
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

def generate_token_number(doctor):
    """
    Generates the next sequential token number for a doctor for today.
    Resets daily (T-001, T-002, ...). Shared by IssueTokenView and
    the appointment check-in flow so numbering never collides.
    """
    today = now().date()
    last_token = Token.objects.filter(
        doctor=doctor,
        issued_at__date=today
    ).order_by('-id').first()

    try:
        last_number = int(last_token.token_number.split('-')[1]) if last_token else 0
        return f"T-{last_number + 1:03d}"
    except (ValueError, IndexError):
        return "T-001"
