import os

from django.core.mail import send_mail
from django.conf import settings
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes
from .tokens import account_activation_token # Your custom generator

def send_verification_email(user):
    token = account_activation_token.make_token(user)
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    
    # Points to your Vite Frontend
    verification_url = f"{os.getenv('FRONTEND_URL', 'http://localhost:5173')}/verify-email/{uid}/{token}/"
    
    subject = 'Verify your Smart Clinic Account'
    message = f'Hi {user.username}, please click the link to verify your account: {verification_url}'
    email_from = settings.EMAIL_HOST_USER
    recipient_list = [user.email]
    
    send_mail(subject, message, email_from, recipient_list, fail_silently=False)