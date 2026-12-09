import logging
import os

from django.core.management.base import BaseCommand

from lottery.models import User

logger = logging.getLogger(__name__)


def normalize_phone(value):
    digits = "".join(character for character in value or "" if character.isdigit())
    if digits.startswith("0"):
        digits = "251" + digits[1:]
    if digits and not digits.startswith("251"):
        digits = "251" + digits
    if len(digits) != 12:
        raise ValueError("Admin phone must be an Ethiopian +251 number.")
    return f"+{digits}"


def ensure_admin_from_env():
    phone_raw = (
        os.environ.get("DJANGO_SUPERUSER_PHONE")
        or os.environ.get("DJANGO_SUPERUSER_PHONE_E164")
        or os.environ.get("ADMIN_PHONE")
        or os.environ.get("ADMIN_USERNAME")
        or ""
    ).strip()
    password = (
        os.environ.get("DJANGO_SUPERUSER_PASSWORD")
        or os.environ.get("ADMIN_PASSWORD")
        or ""
    )
    if not phone_raw or not password:
        return None
    phone = normalize_phone(phone_raw)
    full_name = (
        os.environ.get("DJANGO_SUPERUSER_FULL_NAME")
        or os.environ.get("ADMIN_NAME")
        or "KOKO Admin"
    ).strip() or "KOKO Admin"
    user = User.objects.filter(phone_e164=phone).first()
    if user is None:
        return User.objects.create_superuser(phone, full_name, password)
    user.full_name = user.full_name or full_name
    user.role = User.Role.ADMIN
    user.is_staff = True
    user.is_superuser = True
    user.is_active = True
    user.phone_verified = True
    user.set_password(password)
    user.save()
    return user


class Command(BaseCommand):
    help = "Create or update the Django admin from DJANGO_SUPERUSER_PHONE and DJANGO_SUPERUSER_PASSWORD."

    def handle(self, *args, **options):
        try:
            user = ensure_admin_from_env()
        except ValueError as error:
            self.stderr.write(self.style.ERROR(str(error)))
            return
        if user is None:
            self.stdout.write("Admin env vars are not set; leaving users unchanged.")
            return
        self.stdout.write(self.style.SUCCESS(f"Django admin is ready for {user.phone_e164}."))
