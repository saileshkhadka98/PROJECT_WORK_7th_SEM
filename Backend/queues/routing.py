from django.urls import re_path
from .consumers import QueueConsumer
from notifications.consumers import NotificationConsumer

websocket_urlpatterns = [
    re_path(r'ws/queues/(?P<doctor_id>[\w.@+-]+)/$', QueueConsumer.as_asgi()),
    re_path(r'ws/notifications/(?P<username>[\w.@+-]+)/$', NotificationConsumer.as_asgi()),
]