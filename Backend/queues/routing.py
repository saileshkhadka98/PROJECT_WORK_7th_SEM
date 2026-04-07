from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(
        r'ws/queues/(?P<doctor_id>\d+)/$',
        consumers.QueueConsumer.as_asgi()
    ),
    #NEW NOTIFICATION ROUTE
    re_path(
        r'ws/notifications/(?P<username>[\w.@+-]+)/$', 
        consumers.NotificationConsumer.as_asgi()),
]





# routing.py:
#  Maps WebSocket URL to consumer
#  ws/queues/<doctor_id>/