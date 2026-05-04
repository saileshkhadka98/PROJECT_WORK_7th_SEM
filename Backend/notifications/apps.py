import os
from django.apps import AppConfig

class NotificationsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'notifications'

    def ready(self):
        # 1. Connect your signals
        import notifications.signals

        # 2. Start the scheduler safely.
        # RUN_MAIN ensures this only runs in the actual web server process, 
        # avoiding the RuntimeWarning and duplicate job errors.
        if os.environ.get('RUN_MAIN') == 'true':
            from .utils import start_scheduler
            start_scheduler()