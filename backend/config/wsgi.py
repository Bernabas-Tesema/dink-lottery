import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

# Collect admin CSS and JavaScript before WhiteNoise indexes STATIC_ROOT.
import django

django.setup()
from django.core.management import call_command

call_command("collectstatic", interactive=False, verbosity=0)
call_command("ensure_admin")
call_command("seed_lottery")

from django.core.wsgi import get_wsgi_application

application = get_wsgi_application()
