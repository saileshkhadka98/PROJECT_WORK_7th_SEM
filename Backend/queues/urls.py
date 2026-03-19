from django.urls import path
from .views import (
    IssueTokenView,
    QueueStatusView,
    CallNextView,
)

urlpatterns = [
    path('issue/', IssueTokenView.as_view(), name='issue-token'),
    path('status/<int:doctor_id>/', QueueStatusView.as_view(), name='queue-status'),
    path('call-next/', CallNextView.as_view(), name='call-next'),
]