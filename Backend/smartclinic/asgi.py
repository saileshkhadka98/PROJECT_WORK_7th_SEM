import os
from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from channels.security.websocket import AllowedHostsOriginValidator

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'smartclinic.settings')

# Get Django ASGI application
django_asgi_app = get_asgi_application()

# Import routing
import queues.routing
import notifications.routing

application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": AllowedHostsOriginValidator(
        AuthMiddlewareStack(
            URLRouter(
                queues.routing.websocket_urlpatterns + 
                notifications.routing.websocket_urlpatterns
            )
        )
    ),
})