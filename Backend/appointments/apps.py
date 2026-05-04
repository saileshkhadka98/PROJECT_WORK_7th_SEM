from django.apps import AppConfig
import os

class AppointmentsConfig(AppConfig):
    name = 'appointments'

    def ready(self):
        # 1. Connect signals (OK - keep this)
        import appointments.signals

        # 2. Prevent scheduler from running twice
        # This ensures it only runs in the main process
        if os.environ.get('RUN_MAIN') != 'true':
            return

        # 3. Start scheduler safely
        from . import updater
        updater.start()
        