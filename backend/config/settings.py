import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-change-me")
DEBUG = os.environ.get("DJANGO_DEBUG", "False").lower() == "true"
ALLOWED_HOSTS = [host.strip() for host in os.environ.get(
    "DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1"
).split(",") if host.strip()]

INSTALLED_APPS = [
    "jazzmin",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "lottery",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "lottery.middleware.AdminExceptionMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
AUTH_USER_MODEL = "lottery.User"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

if os.environ.get("DATABASE_URL"):
    import dj_database_url

    DATABASES = {"default": dj_database_url.parse(os.environ["DATABASE_URL"])}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# Admin and the API do not need Redis. A missing local Redis used to be the
# default cache URL on Render, and any cache read then crashed the request.
REDIS_CACHE_URL = os.environ.get("REDIS_CACHE_URL", "").strip()
if REDIS_CACHE_URL:
    CACHES = {
        "default": {
            "BACKEND": "django_redis.cache.RedisCache",
            "LOCATION": REDIS_CACHE_URL,
            "OPTIONS": {
                "CLIENT_CLASS": "django_redis.client.DefaultClient",
                "IGNORE_EXCEPTIONS": True,
            },
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "koko-lottery",
        }
    }

CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "redis://127.0.0.1:6379/0")
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", CELERY_BROKER_URL)
CELERY_TASK_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TIMEZONE = "UTC"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.AllowAny",),
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=6),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}

LOGIN_REDIRECT_URL = "/admin/"
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Addis_Ababa"
USE_I18N = True
USE_TZ = True
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
    },
}
# Serve app static files even when the Render start command skips collectstatic.
WHITENOISE_USE_FINDERS = True
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

def _origins(name, defaults):
    configured = [
        origin.strip() for origin in os.environ.get(name, "").split(",") if origin.strip()
    ]
    return list(dict.fromkeys([*configured, *defaults]))


# The public site is served from its own Render URL and calls this API.
RENDER_FRONTEND_ORIGINS = [
    "https://dink-lottery-1-hdm3.onrender.com",
    "https://dink-lottery-1.onrender.com",
]
CORS_ALLOWED_ORIGINS = _origins("CORS_ALLOWED_ORIGINS", RENDER_FRONTEND_ORIGINS)
CORS_ALLOWED_ORIGIN_REGEXES = [
    r"^https://dink-lottery[a-z0-9-]*\.onrender\.com$",
]
CSRF_TRUSTED_ORIGINS = _origins("CSRF_TRUSTED_ORIGINS", RENDER_FRONTEND_ORIGINS)
CSRF_COOKIE_SECURE = os.environ.get("CSRF_COOKIE_SECURE", "False").lower() == "true"
SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "False").lower() == "true"

JAZZMIN_SETTINGS = {
    "site_title": "KOKO Lottery Admin",
    "site_header": "KOKO Lottery",
    "site_brand": "KOKO Lottery",
    "welcome_sign": "KOKO Lottery administration",
    "copyright": "KOKO Lottery",
    "show_ui_builder": False,
    "changeform_format": "single",
    "topmenu_links": [
        {"name": "View API", "url": "/api/v1/campaigns/", "new_window": True},
    ],
}
def _secret(name):
    value = os.environ.get(name, "").strip()
    if value.lower().startswith("bearer "):
        value = value[7:].strip()
    return value


CHAPA_SECRET_KEY = _secret("CHAPA_SECRET_KEY")
CHAPA_WEBHOOK_SECRET = _secret("CHAPA_WEBHOOK_SECRET")
CHAPA_BASE_URL = os.environ.get("CHAPA_BASE_URL", "https://api.chapa.global/v2").rstrip("/")
# Render terminates TLS. Without this, the Chapa callback is built as http:// and Chapa rejects it.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
CHAPA_PAYMENT_METHODS = os.environ.get("CHAPA_PAYMENT_METHODS", "")
FRONTEND_BASE_URL = os.environ.get("FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
SMSHUB_API_KEY = os.environ.get("SMSHUB_API_KEY", "")
SMSHUB_URL = os.environ.get("SMSHUB_URL", "https://smshub.et/api/sms")
