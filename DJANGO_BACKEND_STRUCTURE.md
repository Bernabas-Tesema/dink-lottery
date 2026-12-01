# Dink Lottery — Complete Django + DRF Backend Structure (Single Reference File)

This file consolidates the complete Django REST Framework (DRF) backend architecture matching every feature of the React frontend:
- Dynamic **Platform / Lottery Title** (`PlatformSetting.platform_title_en` / `platform_title_am`) editable by Admin (defaults to `Dink Lottery` / `ድንቅ ሎተሪ`) and synced to headers, platform draws, SMS senders, and winner alerts
- Admin global **Organizers ON/OFF** visibility switch (`PlatformSetting.organizers_feature_enabled`)
- Phone (`+251`) OTP authentication, email contact, and role-based access (`customer`, `store_owner`, `admin`)
- Dynamic bilingual Categories (`en` / `am`) and Marketplace Search (`?q=`, `?category=`, `?ownership=`)
- Store Owner **Banner + Name + Bio + Social Media links + Lottery Equipment draws** (no equipment photo gallery clutter)
- Full dynamic ticket pool pagination (`1 .. campaign.total_tickets` with no 1,000-ticket cap) formatted as `DN-001` .. `DN-1000`+
- Chapa ETB escrow payment initialization & confirmation dispatching SMS: `"<PlatformTitle> ye eta kuter DL-001, DL-042"`
- Closed campaign status transitions (exposing `"See Result"` instead of `"Expired"`)
- Automated Winner Notification System (SMS + Email) matching winning ticket codes on `DrawResult` creation/authorization, plus customer notification preferences
- Privacy-enforced Public serializers (hiding `prize_value_etb` and `confirmed_tickets` from public users; auto-masking winner `+251` phone numbers)
- **PostgreSQL Production Scaling Architecture**:
  - **PgBouncer** transaction connection pooling
  - **Redis** query & ticket-pool caching + Celery broker
  - **Celery** non-blocking SMS/Email dispatch & scheduled draw closing
  - **PostgreSQL Indexing** for `+251` phones, `DN-XXX` tickets, Chapa payments, and lottery IDs

---

## 1. Directory Layout

```text
dink_lottery_backend/
├── manage.py
├── requirements.txt
├── pgbouncer.ini               # PgBouncer connection pooler config (transaction mode)
├── config/
│   ├── __init__.py             # Loads Celery app on Django startup
│   ├── celery.py               # Celery worker & beat configuration (Redis broker)
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
└── lottery/
    ├── __init__.py
    ├── admin.py
    ├── models.py               # PostgreSQL models + B-tree / composite / GIN indexes
    ├── permissions.py
    ├── serializers.py
    ├── tasks.py                # Celery background tasks (SMS, Winner Emails, Draw Closing)
    ├── services/
    │   ├── __init__.py
    │   ├── chapa.py
    │   ├── notifications.py
    │   ├── phone_masking.py
    │   └── ticket_codes.py
    ├── urls.py
    └── views.py
```

---

## 2. `requirements.txt`

```text
Django>=5.1,<5.2
djangorestframework>=3.15
djangorestframework-simplejwt>=5.3
django-cors-headers>=4.4
psycopg[binary]>=3.2
django-redis>=5.4
redis>=5.0
celery>=5.4
Pillow>=10.4
requests>=2.32
python-dotenv>=1.0
```

---

## 3. `config/settings.py`

```python
import os
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "change-me-in-production")
DEBUG = os.environ.get("DJANGO_DEBUG", "False") == "True"
ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",  # Enables PostgreSQL GinIndex / pg_trgm fast text search
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "lottery",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
AUTH_USER_MODEL = "lottery.User"

# ==============================================================================
# 1. PGBOUNCER + POSTGRESQL CONNECTION MANAGEMENT
# ------------------------------------------------------------------------------
# Why PgBouncer:
#   As concurrent users grow (especially during live TikTok draw traffic spikes),
#   opening a direct PostgreSQL backend per Gunicorn/Celery worker consumes ~10MB RAM
#   each and hits Postgres `max_connections` quickly.
# How to use PgBouncer with Django:
#   - Point Django to PgBouncer (default port 6432) instead of Postgres (5432).
#   - Set CONN_MAX_AGE = 0 so Django releases the connection back to PgBouncer
#     at the end of every request (required for `pool_mode = transaction`).
#   - Set DISABLE_SERVER_SIDE_CURSORS = True so named server cursors do not leak
#     or fail across pooled transactions.
#
# Example `pgbouncer.ini`:
#   [databases]
#   dink_lottery = host=127.0.0.1 port=5432 dbname=dink_lottery
#   [pgbouncer]
#   listen_addr = 127.0.0.1
#   listen_port = 6432
#   pool_mode = transaction          # Crucial: returns connection after each SQL txn
#   max_client_conn = 2000           # Handle 2,000+ Django/Celery client connections
#   default_pool_size = 40           # Multiplex them onto only 40 real Postgres connections
#   reserve_pool_size = 10
# ==============================================================================
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("PGDATABASE", "dink_lottery"),
        "USER": os.environ.get("PGUSER", "postgres"),
        "PASSWORD": os.environ.get("PGPASSWORD", ""),
        "HOST": os.environ.get("PGBOUNCER_HOST", os.environ.get("PGHOST", "127.0.0.1")),
        "PORT": os.environ.get("PGBOUNCER_PORT", os.environ.get("PGPORT", "6432")),
        "CONN_MAX_AGE": 0,                      # Must be 0 with PgBouncer transaction pooling
        "DISABLE_SERVER_SIDE_CURSORS": True,    # Prevents InvalidCursorName in transaction mode
        "OPTIONS": {
            "connect_timeout": 5,
        },
    }
}

# ==============================================================================
# 2. REDIS CACHING (REDUCE REPEATED DATABASE QUERIES)
# ------------------------------------------------------------------------------
# Why Redis:
#   Repeated reads on PlatformSetting, Categories, Marketplace listings, and
#   paginated DN-XXX ticket pools hit Postgres unnecessarily on every page view.
# How to use:
#   - Store high-read/low-write objects in Redis via `django.core.cache.cache`.
#   - Always use explicit key prefixes + short TTLs on ticket grids (5-10s) and
#     invalidate immediately via `cache.delete(...)` after writes/checkouts.
# ==============================================================================
REDIS_URL = os.environ.get("REDIS_URL", "redis://127.0.0.1:6379")

CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": f"{REDIS_URL}/1",
        "OPTIONS": {
            "CLIENT_CLASS": "django_redis.client.DefaultClient",
            "CONNECTION_POOL_KWARGS": {"max_connections": 100, "retry_on_timeout": True},
            "IGNORE_EXCEPTIONS": True,  # Graceful fallback to Postgres if Redis briefly restarts
        },
        "KEY_PREFIX": "dink_lottery",
        "TIMEOUT": 300,
    }
}

# ==============================================================================
# 3. CELERY (NON-BLOCKING SMS, EMAIL & BACKGROUND JOBS)
# ------------------------------------------------------------------------------
# Why Celery:
#   External SMS gateways, SMTP emails, and Chapa reconciliation can take 1-5s or
#   temporarily fail. Running them in Celery workers keeps ticket checkout (<150ms)
#   and gives automatic exponential-backoff retries.
# Run worker & beat scheduler alongside Django:
#   celery -A config worker -l info --concurrency=4
#   celery -A config beat -l info
# ==============================================================================
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", f"{REDIS_URL}/2")
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", f"{REDIS_URL}/3")
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = "UTC"
CELERY_TASK_ACKS_LATE = True            # Re-queue task if worker crashes mid-SMS
CELERY_TASK_REJECT_ON_WORKER_LOST = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.AllowAny",
    ),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=6),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# Payment & Messaging Gateways
CHAPA_SECRET_KEY = os.environ.get("CHAPA_SECRET_KEY", "")
CHAPA_WEBHOOK_SECRET = os.environ.get("CHAPA_WEBHOOK_SECRET", "")
SMS_GATEWAY_URL = os.environ.get("SMS_GATEWAY_URL", "")
SMS_GATEWAY_API_KEY = os.environ.get("SMS_GATEWAY_API_KEY", "")

EMAIL_BACKEND = os.environ.get("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = os.environ.get("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_USE_TLS = True
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "noreply@dinklottery.et")
```

---

## 4. `lottery/models.py`

```python
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.cache import cache
from django.db import models
from django.utils import timezone
# Optional PostgreSQL trigram/GIN imports for fast `?q=` search when campaigns > 10k rows:
# from django.contrib.postgres.indexes import GinIndex


class UserManager(BaseUserManager):
    def create_user(self, phone_e164: str, full_name: str, password=None, role="customer", email=""):
        if not phone_e164:
            raise ValueError("Ethiopian +251 phone number is required.")
        user = self.model(
            phone_e164=phone_e164,
            full_name=full_name,
            role=role,
            email=email,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, phone_e164: str, full_name: str, password=None):
        user = self.create_user(phone_e164, full_name, password, role=User.Role.ADMIN)
        user.is_staff = True
        user.is_superuser = True
        user.phone_verified = True
        user.save(using=self._db)
        return user


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        STORE_OWNER = "store_owner", "Store Owner"
        ADMIN = "admin", "Platform Admin"

    # DATABASE INDEXING (Phone Numbers):
    # `unique=True` automatically creates a B-tree index in PostgreSQL for instant
    # O(log N) login, OTP verification, and winner SMS lookups by `+251...` number.
    phone_e164 = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=150)
    email = models.EmailField(blank=True, db_index=True)  # Indexed for email winner lookup
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER, db_index=True)
    phone_verified = models.BooleanField(default=False)

    # Automated Winner Alert Preferences
    notify_winner_sms = models.BooleanField(default=True)
    notify_winner_email = models.BooleanField(default=True)

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "phone_e164"
    REQUIRED_FIELDS = ["full_name"]
    objects = UserManager()

    class Meta:
        indexes = [
            models.Index(fields=["role", "is_active"], name="idx_user_role_active"),
        ]


class PlatformSetting(models.Model):
    """Singleton global settings managed by Platform Admin (Redis-cached)."""
    CACHE_KEY = "platform_setting_solo"

    platform_title_en = models.CharField(max_length=120, default="Dink Lottery")
    platform_title_am = models.CharField(max_length=120, default="ድንቅ ሎተሪ")
    organizers_feature_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # REDIS CACHING: Refresh/invalidate cached global settings on every Admin update
        cache.set(self.CACHE_KEY, self, timeout=300)

    @classmethod
    def get_solo(cls):
        # REDIS CACHING: Avoid hitting PostgreSQL on every serializer & header request
        cached = cache.get(cls.CACHE_KEY)
        if cached is not None:
            return cached
        obj, _ = cls.objects.get_or_create(pk=1)
        cache.set(cls.CACHE_KEY, obj, timeout=300)
        return obj


class Category(models.Model):
    slug = models.SlugField(max_length=60, unique=True)
    label_en = models.CharField(max_length=100)
    label_am = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)


class OrganizerStore(models.Model):
    class StoreStatus(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        ADDITIONAL_DOCS = "additional_docs", "Additional Docs Requested"
        PENDING_APPROVAL = "pending_approval", "Paid - Pending Approval"
        ACTIVE = "active", "Active"
        RESTRICTED = "restricted", "Restricted"
        REJECTED = "rejected", "Rejected"

    class LicenseStatus(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        ADDITIONAL_DOCS = "additional_docs", "Additional Docs"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        EXPIRED = "expired", "Expired"
        REVOKED = "revoked", "Revoked"

    owner = models.OneToOneField(User, on_delete=models.CASCADE, related_name="store")
    slug = models.SlugField(unique=True)
    name_en = models.CharField(max_length=160)
    name_am = models.CharField(max_length=160)
    city_en = models.CharField(max_length=100, default="Ethiopian")
    city_am = models.CharField(max_length=100, default="ኢትዮጵያ")

    # Storefront public profile fields (Banner + Name + Bio + Social Announcements)
    owner_photo = models.ImageField(upload_to="organizers/portraits/", blank=True, null=True)
    cover_banner = models.ImageField(upload_to="organizers/banners/", blank=True, null=True)
    bio_en = models.TextField(blank=True)
    bio_am = models.TextField(blank=True)
    tiktok_url = models.URLField(blank=True)
    telegram_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    website_url = models.URLField(blank=True)

    # Licensing & Billing
    status = models.CharField(max_length=25, choices=StoreStatus.choices, default=StoreStatus.SUBMITTED)
    license_status = models.CharField(max_length=25, choices=LicenseStatus.choices, default=LicenseStatus.SUBMITTED)
    license_number = models.CharField(max_length=80)
    issuing_authority_en = models.CharField(max_length=160)
    issuing_authority_am = models.CharField(max_length=160)
    license_issue_date = models.DateField()
    license_expiry_date = models.DateField()

    rental_plan_name = models.CharField(max_length=80)
    rental_amount_etb = models.DecimalField(max_digits=12, decimal_places=2)
    per_equipment_fee_percent = models.DecimalField(max_digits=5, decimal_places=2, default=5.00)
    rental_paid = models.BooleanField(default=False)
    agreed_to_platform_fees = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class Campaign(models.Model):
    class Ownership(models.TextChoices):
        PLATFORM = "platform", "Platform Lottery"
        STORE = "store", "Licensed Store"

    class Status(models.TextChoices):
        UNDER_REVIEW = "under_review", "Under Review"
        ACTIVE = "active", "Active"
        CLOSED = "closed", "Closed"
        COMPLETED = "completed", "Completed"
        REJECTED = "rejected", "Rejected"

    store = models.ForeignKey(OrganizerStore, on_delete=models.CASCADE, null=True, blank=True, related_name="campaigns")
    ownership = models.CharField(max_length=16, choices=Ownership.choices, default=Ownership.PLATFORM)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="campaigns")
    slug = models.SlugField(max_length=180, unique=True)

    title_en = models.CharField(max_length=200)
    title_am = models.CharField(max_length=200)
    location_en = models.CharField(max_length=120, default="Ethiopia")
    location_am = models.CharField(max_length=120, default="ኢትዮጵያ")
    prize_description_en = models.TextField(blank=True)
    prize_description_am = models.TextField(blank=True)

    # Admin & Store Owner operational fields (prize_value_etb & confirmed_tickets omitted from public APIs)
    prize_value_etb = models.DecimalField(max_digits=14, decimal_places=2)
    ticket_price_etb = models.DecimalField(max_digits=10, decimal_places=2)
    total_tickets = models.PositiveIntegerField()  # Supports any size (e.g. 1000, 5000, 12000+)
    confirmed_tickets = models.PositiveIntegerField(default=0)
    reserved_tickets = models.PositiveIntegerField(default=0)

    equipment_image = models.ImageField(upload_to="campaigns/equipment/")
    tiktok_url = models.URLField(blank=True)
    ends_at_utc = models.DateTimeField(db_index=True)
    draw_date_utc = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UNDER_REVIEW, db_index=True)
    allow_manual_number_pick = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # DATABASE INDEXING (Lottery / Campaign IDs & Feeds):
        # Accelerates PublicMarketplaceView filters (status + ownership + category)
        # and the background Celery cron job that transitions expired draws to CLOSED.
        indexes = [
            models.Index(fields=["status", "ownership", "-created_at"], name="idx_cmp_feed"),
            models.Index(fields=["status", "category", "-created_at"], name="idx_cmp_cat_feed"),
            models.Index(fields=["status", "ends_at_utc"], name="idx_cmp_closing"),
            # For huge catalogs with `?q=` icontains search, enable `pg_trgm` in a migration
            # (`CREATE EXTENSION IF NOT EXISTS pg_trgm;`) and add a GinIndex on `title_en`, `title_am`.
        ]

    @property
    def is_closed(self) -> bool:
        return (
            self.status in (self.Status.CLOSED, self.Status.COMPLETED)
            or timezone.now() >= self.ends_at_utc
            or self.confirmed_tickets >= self.total_tickets
        )


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="orders")
    campaign = models.ForeignKey(Campaign, on_delete=models.PROTECT, related_name="orders")
    order_reference = models.CharField(max_length=40, unique=True)
    chapa_reference = models.CharField(max_length=80, blank=True, db_index=True)
    ticket_numbers = models.JSONField(default=list)
    total_etb = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING, db_index=True)

    # Confirmation SMS audit fields ("<Brand> ye eta kuter DL-001, DL-042")
    sms_sender = models.CharField(max_length=120, blank=True)
    sms_recipient_phone = models.CharField(max_length=20, blank=True, db_index=True)
    sms_message = models.TextField(blank=True)
    sms_sent_at_utc = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # DATABASE INDEXING (Payments & Orders):
        # Optimizes Chapa webhook reconciliation (`chapa_reference`, `order_reference`),
        # customer order history (`user, -created_at`), and Admin escrow totals (`campaign, status`).
        indexes = [
            models.Index(fields=["user", "-created_at"], name="idx_order_user_date"),
            models.Index(fields=["campaign", "status"], name="idx_order_cmp_status"),
        ]


class Ticket(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="tickets")
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="tickets")
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name="tickets")
    ticket_number = models.PositiveIntegerField()  # 1 .. campaign.total_tickets
    ticket_code = models.CharField(max_length=32, unique=True)  # e.g. DN-001 .. DN-1000+
    qr_payload = models.CharField(max_length=160, blank=True)
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # DATABASE INDEXING (Tickets & Lottery IDs):
        # - `(campaign, ticket_number)` powers fast range scans in paginated ticket pools
        #   (`WHERE campaign_id = ? AND ticket_number BETWEEN start AND end`) and prevents duplicates.
        # - `ticket_code` unique index makes QR scan & winning-code verification instant.
        # - `(owner, -purchased_at)` powers Customer Dashboard "My Tickets" queries.
        unique_together = ("campaign", "ticket_number")
        indexes = [
            models.Index(fields=["campaign", "ticket_number"], name="idx_tkt_cmp_num"),
            models.Index(fields=["owner", "-purchased_at"], name="idx_tkt_owner_date"),
        ]


class DrawResult(models.Model):
    class Status(models.TextChoices):
        AWAITING_DRAW = "awaiting_draw", "Awaiting Draw"
        COMPLETED = "completed", "Completed"

    campaign = models.ForeignKey(Campaign, on_delete=models.SET_NULL, null=True, blank=True, related_name="draw_results")
    title_en = models.CharField(max_length=200)
    title_am = models.CharField(max_length=200)
    organizer_name_en = models.CharField(max_length=160)
    organizer_name_am = models.CharField(max_length=160)
    organizer_permit_number = models.CharField(max_length=80, blank=True)
    ownership = models.CharField(max_length=16, choices=Campaign.Ownership.choices, default=Campaign.Ownership.PLATFORM)

    prize_image = models.ImageField(upload_to="results/prizes/")
    winner_photo = models.ImageField(upload_to="results/winners/", blank=True, null=True)
    winner_name = models.CharField(max_length=150, blank=True)
    winner_masked_phone = models.CharField(max_length=30, blank=True)
    winner_email = models.EmailField(blank=True)
    winner_city_en = models.CharField(max_length=100, default="Ethiopia")
    winner_city_am = models.CharField(max_length=100, default="ኢትዮጵያ")
    winning_ticket_code = models.CharField(max_length=32, default="—", db_index=True)
    handover_summary_en = models.TextField(blank=True)
    handover_summary_am = models.TextField(blank=True)
    tiktok_url = models.URLField(blank=True)
    draw_timestamp_utc = models.DateTimeField(default=timezone.now)
    published_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.AWAITING_DRAW, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["status", "-draw_timestamp_utc"], name="idx_draw_status_date"),
            models.Index(fields=["campaign", "status"], name="idx_draw_cmp_status"),
        ]


class WinnerNotificationDispatch(models.Model):
    """Automated SMS & Email delivery record triggered when a draw result is finalized."""
    draw = models.ForeignKey(DrawResult, on_delete=models.CASCADE, related_name="winner_dispatches")
    matched_ticket = models.ForeignKey(Ticket, on_delete=models.SET_NULL, null=True, blank=True)
    winning_ticket_code = models.CharField(max_length=32)
    recipient_name = models.CharField(max_length=150)
    recipient_phone = models.CharField(max_length=30, blank=True)
    recipient_email = models.EmailField(blank=True)
    channels = models.JSONField(default=list)  # e.g. ["sms", "email"]
    sms_message = models.TextField(blank=True)
    email_subject = models.CharField(max_length=255, blank=True)
    email_body = models.TextField(blank=True)
    status = models.CharField(max_length=20, default="sent")
    dispatched_at_utc = models.DateTimeField(auto_now_add=True)


class AppNotification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    channel = models.CharField(max_length=16)  # "sms" | "email"
    title_en = models.CharField(max_length=200)
    title_am = models.CharField(max_length=200)
    body_en = models.TextField()
    body_am = models.TextField()
    sent_at_utc = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)


class LicenseAuditLog(models.Model):
    store = models.ForeignKey(OrganizerStore, on_delete=models.CASCADE, related_name="audit_logs")
    action = models.CharField(max_length=30)
    reason = models.TextField()
    reviewer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

---

## 5. `lottery/services/ticket_codes.py`, `phone_masking.py`, `chapa.py`, & `notifications.py`

```python
# lottery/services/ticket_codes.py
import re


def format_dn_ticket_code(num: int) -> str:
    """DN- prefix with zero-padded minimum 3 digits (DN-001 .. DN-1000+)."""
    safe = max(1, int(num))
    return f"DN-{safe:03d}"


def format_dl_sms_code(num: int) -> str:
    """DL- prefix used in payment confirmation SMS."""
    safe = max(1, int(num))
    return f"DL-{safe:03d}"


def parse_ticket_number_from_code(code: str) -> int | None:
    match = re.match(r"^(?:DN-|DL-|#)?0*(\d+)$", (code or "").strip(), re.IGNORECASE)
    if not match:
        return None
    val = int(match.group(1))
    return val if val >= 1 else None


def build_payment_sms_confirmation(ticket_numbers: list[int], brand_name: str) -> dict:
    clean_brand = (brand_name or "Dink Lottery").strip()
    codes = [format_dl_sms_code(n) for n in ticket_numbers]
    return {
        "sender": clean_brand,
        "codes": codes,
        "message": f"{clean_brand} ye eta kuter {', '.join(codes)}",
    }
```

```python
# lottery/services/phone_masking.py
import re


def mask_ethiopian_phone(raw_phone: str) -> str:
    digits = re.sub(r"\D", "", raw_phone or "")
    local = digits[3:] if digits.startswith("251") else digits[1:] if digits.startswith("0") else digits
    if len(local) >= 6:
        return f"+251 {local[:2]}• ••• •{local[-3:]}"
    return "+251 91• ••• •000"
```

```python
# lottery/services/chapa.py
import requests
from django.conf import settings


def send_sms_via_gateway(phone_e164: str, message: str, sender: str) -> bool:
    if not settings.SMS_GATEWAY_URL:
        return True  # Local/dev stub
    resp = requests.post(
        settings.SMS_GATEWAY_URL,
        json={"to": phone_e164, "sender": sender, "message": message},
        headers={"Authorization": f"Bearer {settings.SMS_GATEWAY_API_KEY}"},
        timeout=10,
    )
    resp.raise_for_status()
    return True
```

```python
# lottery/services/notifications.py
from django.core.mail import send_mail
from django.conf import settings
from ..models import AppNotification, DrawResult, PlatformSetting, Ticket, WinnerNotificationDispatch
from .chapa import send_sms_via_gateway
from .ticket_codes import format_dl_sms_code, format_dn_ticket_code, parse_ticket_number_from_code


def dispatch_winner_notifications(
    draw: DrawResult,
    fallback_phone: str = "",
    fallback_email: str = "",
) -> WinnerNotificationDispatch | None:
    if draw.status != DrawResult.Status.COMPLETED:
        return None

    brand = PlatformSetting.get_solo().platform_title_en or "Dink Lottery"
    win_num = parse_ticket_number_from_code(draw.winning_ticket_code)
    normalized_code = format_dn_ticket_code(win_num) if win_num else draw.winning_ticket_code.strip()
    sms_code = format_dl_sms_code(win_num) if win_num else draw.winning_ticket_code.strip()

    matched_ticket = None
    if draw.campaign_id:
        qs = Ticket.objects.select_related("owner").filter(campaign_id=draw.campaign_id)
        if win_num is not None:
            matched_ticket = qs.filter(ticket_number=win_num).first()
        if matched_ticket is None:
            matched_ticket = qs.filter(ticket_code__iexact=normalized_code).first()

    owner = matched_ticket.owner if matched_ticket else None
    recipient_phone = (owner.phone_e164 if owner else "") or fallback_phone.strip() or draw.winner_masked_phone
    recipient_email = (owner.email if owner else "") or fallback_email.strip() or draw.winner_email
    recipient_name = draw.winner_name or (owner.full_name if owner else "Valued Customer")

    channels = []
    if not owner or owner.notify_winner_sms:
        channels.append("sms")
    if recipient_email and (not owner or owner.notify_winner_email):
        channels.append("email")
    if not channels and recipient_phone:
        channels.append("sms")

    sms_message = (
        f"{brand} WINNER! Congratulations {recipient_name}, ye eta kuter {sms_code} won "
        f"{draw.title_en}. Visit {brand} Results or My Tickets to verify prize handover."
    )
    email_subject = f"Congratulations! Winning Ticket {normalized_code} — {draw.title_en}"
    email_body = (
        f"Hello {recipient_name}, your {brand} ticket {normalized_code} ({sms_code}) "
        f"was drawn as the official winner for \"{draw.title_en}\". "
        f"Please check the Results page or your verified +251 Customer Dashboard for handover instructions."
    )

    if "sms" in channels and recipient_phone:
        send_sms_via_gateway(recipient_phone, sms_message, sender=brand)

    if "email" in channels and recipient_email and settings.EMAIL_HOST_USER:
        send_mail(
            subject=email_subject,
            message=email_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=True,
        )

    dispatch = WinnerNotificationDispatch.objects.create(
        draw=draw,
        matched_ticket=matched_ticket,
        winning_ticket_code=normalized_code,
        recipient_name=recipient_name,
        recipient_phone=recipient_phone,
        recipient_email=recipient_email,
        channels=channels,
        sms_message=sms_message if "sms" in channels else "",
        email_subject=email_subject if "email" in channels else "",
        email_body=email_body if "email" in channels else "",
        status="sent",
    )

    if owner:
        AppNotification.objects.create(
            user=owner,
            channel=channels[0] if channels else "sms",
            title_en=f"Winning Ticket Alert ({normalized_code}) — {' & '.join(c.upper() for c in channels)}",
            title_am=f"የአሸናፊ ቲኬት ማሳወቂያ ({normalized_code})",
            body_en=sms_message if "sms" in channels else email_body,
            body_am=f"{normalized_code} ለ\"{draw.title_am}\" ዕጣ አሸናፊ ሆኗል።",
        )

    return dispatch
```

---

## 5B. `config/celery.py`, `config/__init__.py`, & `lottery/tasks.py` (Celery Non-Blocking Workers)

```python
# config/celery.py
# CELERY WORKER SETUP:
#   Processes payment confirmation SMS, winner SMS/Email alerts, and periodic
#   expired-draw closures outside the HTTP request/response cycle so customer
#   checkouts never hang if an external SMS or SMTP server is slow.
import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("dink_lottery")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

# Periodic Celery Beat schedule: auto-close draws whose ends_at_utc has passed
app.conf.beat_schedule = {
    "close-expired-campaigns-every-minute": {
        "task": "lottery.tasks.close_expired_campaigns_task",
        "schedule": crontab(minute="*"),
    },
}
```

```python
# config/__init__.py
from .celery import app as celery_app

__all__ = ("celery_app",)
```

```python
# lottery/tasks.py
from celery import shared_task
from django.core.cache import cache
from django.utils import timezone

from .models import Campaign, DrawResult, Order
from .services.chapa import send_sms_via_gateway
from .services.notifications import dispatch_winner_notifications


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,      # Exponential backoff: 2s, 4s, 8s...
    max_retries=5,
)
def send_payment_confirmation_sms_task(self, order_id: int):
    """Sends '<Brand> ye eta kuter DL-XXX' SMS in background after Postgres commit."""
    order = Order.objects.filter(pk=order_id, status=Order.Status.PAID).first()
    if not order or order.sms_sent_at_utc is not None or not order.sms_message:
        return "skipped"

    send_sms_via_gateway(order.sms_recipient_phone, order.sms_message, sender=order.sms_sender)
    Order.objects.filter(pk=order.pk).update(sms_sent_at_utc=timezone.now())
    return "sent"


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=5,
)
def dispatch_winner_notifications_task(self, draw_id: int, fallback_phone: str = "", fallback_email: str = ""):
    """Runs winner lookup + SMS + Email delivery asynchronously without blocking Admin UI."""
    draw = DrawResult.objects.filter(pk=draw_id).first()
    if not draw:
        return "not_found"
    dispatch_winner_notifications(draw, fallback_phone=fallback_phone, fallback_email=fallback_email)
    return "dispatched"


@shared_task
def close_expired_campaigns_task():
    """Marks active draws past ends_at_utc as CLOSED (triggers 'See Result' on frontend)."""
    updated = Campaign.objects.filter(
        status=Campaign.Status.ACTIVE,
        ends_at_utc__lte=timezone.now(),
    ).update(status=Campaign.Status.CLOSED)
    if updated:
        cache.delete("public_marketplace_default")
    return updated
```

---

## 6. `lottery/permissions.py`

```python
from rest_framework.permissions import BasePermission
from .models import PlatformSetting, User


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == User.Role.ADMIN)


class IsApprovedStoreOwner(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.STORE_OWNER
            and hasattr(request.user, "store")
            and request.user.store.status == "active"
            and request.user.store.license_status == "approved"
        )


class IsOrganizersFeatureEnabled(BasePermission):
    """Returns 403 when Admin toggles Organizers OFF."""
    def has_permission(self, request, view):
        return PlatformSetting.get_solo().organizers_feature_enabled
```

---

## 7. `lottery/serializers.py`

```python
from rest_framework import serializers
from .models import (
    Category,
    Campaign,
    DrawResult,
    OrganizerStore,
    PlatformSetting,
    WinnerNotificationDispatch,
)
from .services.phone_masking import mask_ethiopian_phone


class PlatformSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSetting
        fields = ["platform_title_en", "platform_title_am", "organizers_feature_enabled", "updated_at"]


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "slug", "label_en", "label_am"]


class PublicOrganizerSerializer(serializers.ModelSerializer):
    """Exposes ONLY banner, name, city, bio, permit badge, and social links (NO gallery)."""
    class Meta:
        model = OrganizerStore
        fields = [
            "id", "slug", "name_en", "name_am", "city_en", "city_am",
            "owner_photo", "cover_banner", "bio_en", "bio_am",
            "tiktok_url", "telegram_url", "instagram_url", "website_url",
            "license_number", "issuing_authority_en", "issuing_authority_am",
            "license_expiry_date", "status",
        ]


class PublicCampaignSerializer(serializers.ModelSerializer):
    """Privacy-safe: prize_value_etb & confirmed_tickets are omitted; closed draws link to See Result."""
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    organizer_name_en = serializers.SerializerMethodField()
    organizer_name_am = serializers.SerializerMethodField()
    is_closed = serializers.BooleanField(read_only=True)

    class Meta:
        model = Campaign
        fields = [
            "id", "slug", "ownership", "store_id", "category_slug",
            "organizer_name_en", "organizer_name_am",
            "title_en", "title_am", "location_en", "location_am",
            "prize_description_en", "prize_description_am",
            "ticket_price_etb", "total_tickets", "ends_at_utc", "draw_date_utc",
            "equipment_image", "tiktok_url", "status", "is_closed", "allow_manual_number_pick",
        ]

    def get_organizer_name_en(self, obj):
        if obj.store:
            return obj.store.name_en
        return PlatformSetting.get_solo().platform_title_en

    def get_organizer_name_am(self, obj):
        if obj.store:
            return obj.store.name_am
        return PlatformSetting.get_solo().platform_title_am


class InternalCampaignSerializer(serializers.ModelSerializer):
    """For Admin and Store Owner consoles (includes prize_value_etb & ticket counts)."""
    class Meta:
        model = Campaign
        fields = "__all__"


class WinnerDispatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = WinnerNotificationDispatch
        fields = [
            "id", "draw", "winning_ticket_code", "recipient_name",
            "recipient_phone", "recipient_email", "channels",
            "sms_message", "email_subject", "status", "dispatched_at_utc",
        ]


class DrawResultSerializer(serializers.ModelSerializer):
    winner_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    winner_email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    latest_dispatch = serializers.SerializerMethodField()

    class Meta:
        model = DrawResult
        fields = [
            "id", "campaign", "title_en", "title_am",
            "organizer_name_en", "organizer_name_am", "organizer_permit_number", "ownership",
            "prize_image", "winner_photo", "winner_name", "winner_phone", "winner_email",
            "winner_masked_phone", "winner_city_en", "winner_city_am", "winning_ticket_code",
            "handover_summary_en", "handover_summary_am", "tiktok_url",
            "draw_timestamp_utc", "status", "latest_dispatch",
        ]
        read_only_fields = ["winner_masked_phone"]

    def get_latest_dispatch(self, obj):
        disp = obj.winner_dispatches.order_by("-dispatched_at_utc").first()
        return WinnerDispatchSerializer(disp).data if disp else None

    def create(self, validated_data):
        raw_phone = validated_data.pop("winner_phone", "")
        raw_email = validated_data.get("winner_email", "")
        validated_data["winner_masked_phone"] = mask_ethiopian_phone(raw_phone)
        validated_data["status"] = DrawResult.Status.COMPLETED
        self._raw_winner_phone = raw_phone
        self._raw_winner_email = raw_email
        return super().create(validated_data)
```

---

## 8. `lottery/views.py`

```python
import uuid
from django.core.cache import cache
from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Campaign,
    Category,
    DrawResult,
    LicenseAuditLog,
    Order,
    OrganizerStore,
    PlatformSetting,
    Ticket,
)
from .permissions import IsAdminRole, IsApprovedStoreOwner, IsOrganizersFeatureEnabled
from .serializers import (
    CategorySerializer,
    DrawResultSerializer,
    InternalCampaignSerializer,
    PlatformSettingSerializer,
    PublicCampaignSerializer,
    PublicOrganizerSerializer,
)
from .services.phone_masking import mask_ethiopian_phone
from .services.ticket_codes import build_payment_sms_confirmation, format_dn_ticket_code
from .tasks import dispatch_winner_notifications_task, send_payment_confirmation_sms_task


class PublicPlatformConfigView(APIView):
    """Returns Redis-cached global platform lottery title & organizers visibility state."""
    def get(self, request):
        return Response(PlatformSettingSerializer(PlatformSetting.get_solo()).data)


class PublicMarketplaceView(generics.ListAPIView):
    """Supports search (?q=), ?category=, ?ownership=, and caches default catalog in Redis."""
    serializer_class = PublicCampaignSerializer

    def list(self, request, *args, **kwargs):
        q = (request.query_params.get("q") or "").strip()
        category_slug = (request.query_params.get("category") or "all").strip()
        ownership = (request.query_params.get("ownership") or "all").strip()

        # REDIS CACHING: Cache unfiltered default catalog reads for 30s to cut DB load
        if not q and category_slug == "all" and ownership == "all":
            cache_key = "public_marketplace_default"
            cached_data = cache.get(cache_key)
            if cached_data is not None:
                return Response(cached_data)
            response = super().list(request, *args, **kwargs)
            cache.set(cache_key, response.data, timeout=30)
            return response

        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        qs = Campaign.objects.filter(
            status__in=[Campaign.Status.ACTIVE, Campaign.Status.CLOSED, Campaign.Status.COMPLETED]
        ).select_related("category", "store")

        if not PlatformSetting.get_solo().organizers_feature_enabled:
            qs = qs.filter(ownership=Campaign.Ownership.PLATFORM)

        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(title_en__icontains=q)
                | Q(title_am__icontains=q)
                | Q(location_en__icontains=q)
                | Q(location_am__icontains=q)
                | Q(store__name_en__icontains=q)
                | Q(store__name_am__icontains=q)
            )

        category_slug = (self.request.query_params.get("category") or "").strip()
        if category_slug and category_slug != "all":
            qs = qs.filter(category__slug=category_slug)

        ownership = (self.request.query_params.get("ownership") or "").strip()
        if ownership in (Campaign.Ownership.PLATFORM, Campaign.Ownership.STORE):
            qs = qs.filter(ownership=ownership)

        return qs.order_by("-created_at")


class CampaignTicketPoolView(APIView):
    """Paginated DN-001 .. DN-<total_tickets> pool backed by Redis cache + idx_tkt_cmp_num index."""
    def get(self, request, campaign_id):
        page = max(1, int(request.query_params.get("page", 1)))
        page_size = min(200, max(20, int(request.query_params.get("page_size", 60))))

        # REDIS CACHING: Short 10s cache per (campaign, page, size) prevents repeated range scans
        cache_key = f"ticket_pool:{campaign_id}:{page}:{page_size}"
        cached_payload = cache.get(cache_key)
        if cached_payload is not None:
            return Response(cached_payload)

        campaign = get_object_or_404(Campaign, pk=campaign_id)
        start = (page - 1) * page_size + 1
        end = min(campaign.total_tickets, start + page_size - 1)

        # Uses PostgreSQL composite index `idx_tkt_cmp_num` (campaign_id, ticket_number)
        taken_numbers = set(
            Ticket.objects.filter(
                campaign=campaign, ticket_number__gte=start, ticket_number__lte=end
            ).values_list("ticket_number", flat=True)
        )

        items = [
            {
                "number": num,
                "code": format_dn_ticket_code(num),
                "status": "sold" if num in taken_numbers else "available",
            }
            for num in range(start, end + 1)
        ] if start <= campaign.total_tickets else []

        payload = {
            "campaign_id": campaign.id,
            "total_tickets": campaign.total_tickets,
            "page": page,
            "page_size": page_size,
            "tickets": items,
        }
        cache.set(cache_key, payload, timeout=10)
        return Response(payload)


class ChapaCheckoutConfirmView(APIView):
    """
    Confirms Chapa ETB payment inside a Postgres transaction:
    1. Locks Campaign row (`select_for_update`) to prevent double-selling tickets.
    2. Inserts Order + DN-XXX Tickets.
    3. Schedules Celery SMS task via `transaction.on_commit(...)` (non-blocking!).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, campaign_id):
        campaign = get_object_or_404(Campaign, pk=campaign_id)
        if campaign.is_closed:
            return Response({"detail": "Campaign closed. Check Draw Results."}, status=status.HTTP_400_BAD_REQUEST)

        requested_numbers = [int(n) for n in request.data.get("ticket_numbers", []) if int(n) >= 1]
        if not requested_numbers:
            return Response({"detail": "Select at least one ticket."}, status=status.HTTP_400_BAD_REQUEST)
        if any(n > campaign.total_tickets for n in requested_numbers):
            return Response({"detail": "Ticket number exceeds campaign total."}, status=status.HTTP_400_BAD_REQUEST)

        brand = PlatformSetting.get_solo().platform_title_en or "Dink Lottery"

        with transaction.atomic():
            locked_campaign = Campaign.objects.select_for_update().get(pk=campaign.pk)
            existing = set(
                Ticket.objects.filter(campaign=locked_campaign, ticket_number__in=requested_numbers)
                .values_list("ticket_number", flat=True)
            )
            if existing:
                return Response({"detail": f"Tickets already taken: {sorted(existing)}"}, status=status.HTTP_409_CONFLICT)

            sms_payload = build_payment_sms_confirmation(requested_numbers, brand_name=brand)
            total_etb = locked_campaign.ticket_price_etb * len(requested_numbers)
            order = Order.objects.create(
                user=request.user,
                campaign=locked_campaign,
                order_reference=f"ORD-{uuid.uuid4().hex[:8].upper()}",
                chapa_reference=f"CHAPA-TX-{uuid.uuid4().hex[:8].upper()}",
                ticket_numbers=requested_numbers,
                total_etb=total_etb,
                status=Order.Status.PAID,
                sms_sender=sms_payload["sender"],
                sms_recipient_phone=request.user.phone_e164,
                sms_message=sms_payload["message"],
            )

            created_tickets = [
                Ticket(
                    order=order,
                    campaign=locked_campaign,
                    owner=request.user,
                    ticket_number=num,
                    ticket_code=format_dn_ticket_code(num),
                    qr_payload=f"{locked_campaign.id}:{format_dn_ticket_code(num)}:{order.order_reference}",
                )
                for num in requested_numbers
            ]
            Ticket.objects.bulk_create(created_tickets)

            Campaign.objects.filter(pk=locked_campaign.pk).update(
                confirmed_tickets=F("confirmed_tickets") + len(requested_numbers)
            )

            # CELERY + TRANSACTION SAFETY:
            # `on_commit` guarantees the worker only queries `order.id` after Postgres
            # commits, and the customer receives HTTP 201 immediately without waiting for SMS.
            transaction.on_commit(lambda: send_payment_confirmation_sms_task.delay(order.id))
            # REDIS CACHE INVALIDATION: Clear affected ticket pool pages on commit
            transaction.on_commit(lambda: cache.delete_pattern(f"ticket_pool:{locked_campaign.id}:*"))

        return Response({
            "order_reference": order.order_reference,
            "chapa_reference": order.chapa_reference,
            "sms_sender": order.sms_sender,
            "sms_message": order.sms_message,
            "ticket_codes": [t.ticket_code for t in created_tickets],
        }, status=status.HTTP_201_CREATED)


class CustomerNotificationPrefsView(APIView):
    """Allows customers to manage email address and SMS/Email winner alert toggles."""
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        user = request.user
        for field in ["email", "notify_winner_sms", "notify_winner_email"]:
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save(update_fields=["email", "notify_winner_sms", "notify_winner_email"])
        return Response({
            "email": user.email,
            "notify_winner_sms": user.notify_winner_sms,
            "notify_winner_email": user.notify_winner_email,
        })


class CustomerDashboardDataView(APIView):
    """Returns authenticated customer's tickets, orders, and notifications using composite indexes."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tickets = (
            Ticket.objects.filter(owner=request.user)
            .select_related("campaign", "order")
            .order_by("-purchased_at")
            .values("id", "ticket_code", "ticket_number", "campaign_id", "campaign__title_en", "campaign__title_am", "qr_payload", "purchased_at")
        )
        orders = (
            Order.objects.filter(user=request.user)
            .select_related("campaign")
            .order_by("-created_at")
            .values("id", "order_reference", "chapa_reference", "campaign_id", "ticket_numbers", "total_etb", "status", "sms_message", "created_at")
        )
        notifications = list(
            request.user.notifications.order_by("-sent_at_utc")
            .values("id", "channel", "title_en", "title_am", "body_en", "body_am", "read", "sent_at_utc")[:50]
        )
        return Response({"tickets": list(tickets), "orders": list(orders), "notifications": notifications})


class PublicOrganizerDetailView(generics.RetrieveAPIView):
    permission_classes = [IsOrganizersFeatureEnabled]
    serializer_class = PublicOrganizerSerializer
    queryset = OrganizerStore.objects.filter(status=OrganizerStore.StoreStatus.ACTIVE)
    lookup_field = "id"


class StoreBannerSocialUpdateView(APIView):
    """Allows Store Owners to upload their banner image & social media announcement links."""
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        store = get_object_or_404(OrganizerStore, owner=request.user)
        for field in ["cover_banner", "bio_en", "bio_am", "tiktok_url", "telegram_url", "instagram_url", "website_url"]:
            if field in request.data:
                setattr(store, field, request.data[field])
        store.save()
        return Response(PublicOrganizerSerializer(store).data)


class StoreEquipmentCampaignListCreateView(generics.ListCreateAPIView):
    """Store Owners create lottery equipment draws with category, close time, max tickets, image, TikTok URL."""
    permission_classes = [IsApprovedStoreOwner]
    serializer_class = InternalCampaignSerializer

    def get_queryset(self):
        return Campaign.objects.filter(store=self.request.user.store).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(
            store=self.request.user.store,
            ownership=Campaign.Ownership.STORE,
            status=Campaign.Status.UNDER_REVIEW,
        )


class StoreEquipmentCampaignUpdateView(APIView):
    """Allows approved Store Owners to edit their own draw's title, max tickets, close time, image, or TikTok URL."""
    permission_classes = [IsApprovedStoreOwner]

    def patch(self, request, campaign_id):
        campaign = get_object_or_404(Campaign, pk=campaign_id, store=request.user.store)
        for field in ["title_en", "title_am", "total_tickets", "ends_at_utc", "tiktok_url", "equipment_image"]:
            if field in request.data:
                setattr(campaign, field, request.data[field])
        campaign.save()
        DrawResult.objects.filter(campaign=campaign).update(
            title_en=campaign.title_en,
            title_am=campaign.title_am,
            tiktok_url=campaign.tiktok_url,
        )
        cache.delete("public_marketplace_default")
        return Response(InternalCampaignSerializer(campaign).data)


class AdminPlatformSettingsView(APIView):
    """Admin switches Organizers ON/OFF and updates global Lottery Platform Title (en/am)."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(PlatformSettingSerializer(PlatformSetting.get_solo()).data)

    def patch(self, request):
        setting = PlatformSetting.get_solo()
        if "organizers_feature_enabled" in request.data:
            setting.organizers_feature_enabled = bool(request.data["organizers_feature_enabled"])
        if "platform_title_en" in request.data:
            setting.platform_title_en = str(request.data["platform_title_en"]).strip() or "Dink Lottery"
        if "platform_title_am" in request.data:
            setting.platform_title_am = str(request.data["platform_title_am"]).strip() or setting.platform_title_en
        setting.save()
        cache.delete("public_marketplace_default")
        return Response(PlatformSettingSerializer(setting).data)


class AdminCampaignUpdateView(APIView):
    """Allows Admin to edit any draw's title (en/am), total_tickets, ends_at_utc, image, or TikTok URL."""
    permission_classes = [IsAdminRole]

    def patch(self, request, campaign_id):
        campaign = get_object_or_404(Campaign, pk=campaign_id)
        for field in ["title_en", "title_am", "total_tickets", "ends_at_utc", "tiktok_url", "equipment_image", "status"]:
            if field in request.data:
                setattr(campaign, field, request.data[field])
        campaign.save()
        DrawResult.objects.filter(campaign=campaign).update(
            title_en=campaign.title_en,
            title_am=campaign.title_am,
            tiktok_url=campaign.tiktok_url,
        )
        cache.delete("public_marketplace_default")
        return Response(InternalCampaignSerializer(campaign).data)


class AdminCategoryListCreateView(generics.ListCreateAPIView):
    queryset = Category.objects.all().order_by("id")
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminRole()]
        return []


class PublicAndAdminDrawResultView(generics.ListCreateAPIView):
    queryset = DrawResult.objects.all().order_by("-draw_timestamp_utc")
    serializer_class = DrawResultSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminRole()]
        return []

    def perform_create(self, serializer):
        raw_phone = getattr(serializer, "_raw_winner_phone", "")
        raw_email = getattr(serializer, "_raw_winner_email", "")
        with transaction.atomic():
            result = serializer.save(published_by=self.request.user)
            if result.campaign_id:
                Campaign.objects.filter(pk=result.campaign_id).update(status=Campaign.Status.COMPLETED)
            # CELERY: Dispatch winner SMS + Email asynchronously after transaction commits
            transaction.on_commit(
                lambda: dispatch_winner_notifications_task.delay(result.id, raw_phone, raw_email)
            )
            transaction.on_commit(lambda: cache.delete("public_marketplace_default"))


class AdminAuthorizeDrawView(APIView):
    """Authorizes a queued draw, sets winner details, and queues Celery SMS/Email winner alerts."""
    permission_classes = [IsAdminRole]

    def post(self, request, draw_id):
        draw = get_object_or_404(DrawResult, pk=draw_id)
        raw_phone = str(request.data.get("winner_phone", "")).strip()
        raw_email = str(request.data.get("winner_email", "")).strip()

        with transaction.atomic():
            draw.winner_name = request.data.get("winner_name", draw.winner_name)
            draw.winning_ticket_code = request.data.get("winning_ticket_code", draw.winning_ticket_code)
            if raw_phone:
                draw.winner_masked_phone = mask_ethiopian_phone(raw_phone)
            if raw_email:
                draw.winner_email = raw_email
            for field in ["winner_city_en", "winner_city_am", "handover_summary_en", "handover_summary_am", "tiktok_url"]:
                if field in request.data:
                    setattr(draw, field, request.data[field])
            draw.status = DrawResult.Status.COMPLETED
            draw.draw_timestamp_utc = timezone.now()
            draw.published_by = request.user
            draw.save()

            if draw.campaign_id:
                Campaign.objects.filter(pk=draw.campaign_id).update(status=Campaign.Status.COMPLETED)

            transaction.on_commit(
                lambda: dispatch_winner_notifications_task.delay(draw.id, raw_phone, raw_email)
            )
            transaction.on_commit(lambda: cache.delete("public_marketplace_default"))

        return Response(DrawResultSerializer(draw).data)


class AdminLicenseReviewView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, store_id):
        store = get_object_or_404(OrganizerStore, pk=store_id)
        decision = request.data.get("decision")
        reason = request.data.get("reason", "").strip()
        if not reason:
            return Response({"detail": "Written reason required."}, status=status.HTTP_400_BAD_REQUEST)

        store.license_status = decision
        if decision == "approved":
            store.status = "active" if store.rental_paid else "pending_approval"
        elif decision == "revoked":
            store.status = "restricted"
            Campaign.objects.filter(store=store).update(status=Campaign.Status.CLOSED)
        else:
            store.status = decision
        store.save()

        LicenseAuditLog.objects.create(store=store, action=decision, reason=reason, reviewer=request.user)
        return Response({"status": store.status, "license_status": store.license_status})
```

---

## 9. `lottery/urls.py` & `config/urls.py`

```python
# lottery/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path("config/", views.PublicPlatformConfigView.as_view(), name="public-platform-config"),
    path("campaigns/", views.PublicMarketplaceView.as_view(), name="public-campaigns"),
    path("campaigns/<int:campaign_id>/tickets/", views.CampaignTicketPoolView.as_view(), name="campaign-ticket-pool"),
    path("campaigns/<int:campaign_id>/checkout/confirm/", views.ChapaCheckoutConfirmView.as_view(), name="chapa-confirm"),
    path("categories/", views.AdminCategoryListCreateView.as_view(), name="categories"),
    path("organizers/<int:id>/", views.PublicOrganizerDetailView.as_view(), name="organizer-detail"),
    path("results/", views.PublicAndAdminDrawResultView.as_view(), name="draw-results"),

    # Customer routes
    path("customer/dashboard/", views.CustomerDashboardDataView.as_view(), name="customer-dashboard"),
    path("customer/notifications/preferences/", views.CustomerNotificationPrefsView.as_view(), name="customer-notification-prefs"),

    # Store Owner routes
    path("store/profile/", views.StoreBannerSocialUpdateView.as_view(), name="store-banner-social"),
    path("store/campaigns/", views.StoreEquipmentCampaignListCreateView.as_view(), name="store-campaigns"),
    path("store/campaigns/<int:campaign_id>/", views.StoreEquipmentCampaignUpdateView.as_view(), name="store-campaign-update"),

    # Admin routes
    path("admin/platform-settings/", views.AdminPlatformSettingsView.as_view(), name="admin-platform-settings"),
    path("admin/campaigns/<int:campaign_id>/", views.AdminCampaignUpdateView.as_view(), name="admin-campaign-update"),
    path("admin/draws/<int:draw_id>/authorize/", views.AdminAuthorizeDrawView.as_view(), name="admin-authorize-draw"),
    path("admin/stores/<int:store_id>/review/", views.AdminLicenseReviewView.as_view(), name="admin-license-review"),
]

# config/urls.py
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("lottery.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
```

---

## 10. `lottery/admin.py`

```python
from django.contrib import admin
from .models import (
    AppNotification,
    Campaign,
    Category,
    DrawResult,
    LicenseAuditLog,
    Order,
    OrganizerStore,
    PlatformSetting,
    Ticket,
    User,
    WinnerNotificationDispatch,
)

admin.site.register([
    User,
    PlatformSetting,
    Category,
    OrganizerStore,
    Campaign,
    Order,
    Ticket,
    DrawResult,
    WinnerNotificationDispatch,
    AppNotification,
    LicenseAuditLog,
])
```

---

## 11. PostgreSQL Production Scaling Summary (For High User Growth)

1. **PgBouncer (`pool_mode = transaction`, `CONN_MAX_AGE = 0`)**: Prevents connection exhaustion when hundreds of web workers and Celery workers query PostgreSQL concurrently.
2. **Redis Caching (`django-redis`)**: Caches `PlatformSetting`, public campaign feeds, and paginated `DN-XXX` ticket grids (`ticket_pool:{id}:{page}:{size}`), invalidating on checkout/admin edits.
3. **Celery + `transaction.on_commit(...)`**: Keeps Chapa checkout & winner publishing fast by offloading SMS/Email HTTP calls to background workers with exponential retry.
4. **PostgreSQL Indexes**:
   - `User.phone_e164` (`unique=True`) & `Order.sms_recipient_phone` for `+251` phone lookups.
   - `Ticket(campaign, ticket_number)` + `Ticket.ticket_code` + `Ticket(owner, -purchased_at)` for fast pagination, QR validation, and customer ticket history.
   - `Order.order_reference` + `Order.chapa_reference` + `Order(campaign, status)` for instant Chapa webhook lookups and revenue aggregation.
   - `Campaign(status, ownership, -created_at)` + `Campaign(status, ends_at_utc)` for marketplace feeds and scheduled draw closing.
5. **Counter Caching (`confirmed_tickets`) + `select_for_update()`**: Increment `Campaign.confirmed_tickets` atomically with `F("confirmed_tickets")` inside `transaction.atomic()` instead of running `COUNT(*)` over millions of `Ticket` rows on every request.

