#!/usr/bin/env bash
set -euo pipefail

python -m pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py collectstatic --noinput
python manage.py ensure_admin
python manage.py seed_lottery
python -m gunicorn config.wsgi:application --bind "0.0.0.0:${PORT}"
