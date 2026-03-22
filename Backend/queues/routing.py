from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(
        r'ws/queues/(?P<doctor_id>\d+)/$',
        consumers.QueueConsumer.as_asgi()
    ),
]


# ## What Each File Does
# ```
# consumers.py:
# ✅ Handles WebSocket connections
# ✅ Sends queue data on connect
# ✅ Updates all connected clients
# ✅ Recalculates priority scores
# ✅ Calculates ECT per position

# routing.py:
# ✅ Maps WebSocket URL to consumer
# ✅ ws/queues/<doctor_id>/