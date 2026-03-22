import os

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'smartclinic.settings')

from django.core.asgi import get_asgi_application

django_asgi_app = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
import queues.routing

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    'websocket': AuthMiddlewareStack(
        URLRouter(
            queues.routing.websocket_urlpatterns
        )
    ),
})

