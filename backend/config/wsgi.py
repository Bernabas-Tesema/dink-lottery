import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
application = get_wsgi_application()

# Render's start command may not call collectstatic. Gather admin assets on boot.
from django.core.management import call_command

call_command("collectstatic", interactive=False, verbosity=0)
