from django.urls import path
from .views import (
    CancelTokenView,
    IssueTokenView,
    QueueStatusView,
    CallNextView,
    PatientTokenView
)

urlpatterns = [
    path('issue/', IssueTokenView.as_view(), name='issue-token'),
    path('status/<int:doctor_id>/', QueueStatusView.as_view(), name='queue-status'),
    path('call-next/', CallNextView.as_view(), name='call-next'),
    path('cancel/<int:token_id>/', CancelTokenView.as_view(), name='cancel-token'),
    path('my-token/', PatientTokenView.as_view(), name='my-token'),

]