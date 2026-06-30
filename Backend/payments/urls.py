from django.urls import path
from . import views

urlpatterns = [
    path('initiate/', views.initiate_payment, name='initiate-payment'),
    path('khalti/verify/', views.khalti_verify, name='khalti-verify'),
    path('my-payments/', views.my_payments, name='my-payments'),
    path('all-payments/', views.all_payments, name='all-payments'),
]