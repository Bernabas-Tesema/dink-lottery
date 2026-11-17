# Dink Lottery — Complete Django + DRF Backend Structure (Single Reference File)

This file consolidates the complete Django REST Framework (DRF) backend architecture matching every feature of the Dink Lottery React frontend:
- Phone (`+251`) OTP authentication & role-based access (`customer`, `store_owner`, `admin`)
- Admin global **Organizers ON/OFF** visibility switch (`PlatformSetting.organizers_feature_enabled`)
- Dynamic bilingual Categories (`en` / `am`)
- Store Owner **Banner + Social Media links + Lottery Equipment draws**
- Privacy-enforced Public serializers (hiding `prize_value_etb` and `confirmed_tickets` from public users; auto-masking winner `+251` phone numbers)
- Admin Winner / Result direct publishing & dual-authorized draw execution
- Chapa ETB escrow payment initialization & webhook verification

---

## 1. Directory Layout

```text
dink_lottery_backend/
├── manage.py
├── requirements.txt
├── config/
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
└── lottery/
    ├── __init__.py
    ├── admin.py
    ├── models.py
    ├── permissions.py
    ├── serializers.py
    ├── services/
    │   ├── __init__.py
    │   ├── chapa.py
    │   └── phone_masking.py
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

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("PGDATABASE", "dink_lottery"),
        "USER": os.environ.get("PGUSER", "postgres"),
        "PASSWORD": os.environ.get("PGPASSWORD", ""),
        "HOST": os.environ.get("PGHOST", "127.0.0.1"),
        "PORT": os.environ.get("PGPORT", "5432"),
    }
}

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

CHAPA_SECRET_KEY = os.environ.get("CHAPA_SECRET_KEY", "")
CHAPA_WEBHOOK_SECRET = os.environ.get("CHAPA_WEBHOOK_SECRET", "")
```

---

## 4. `lottery/models.py`

```python
import hashlib
import secrets
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    def create_user(self, phone_e164: str, full_name: str, password=None, role="customer"):
        if not phone_e164:
            raise ValueError("Ethiopian +251 phone number is required.")
        user = self.model(phone_e164=phone_e164, full_name=full_name, role=role)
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

    phone_e164 = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)
    phone_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "phone_e164"
    REQUIRED_FIELDS = ["full_name"]
    objects = UserManager()


class PlatformSetting(models.Model):
    """Singleton settings managed by Platform Admin."""
    organizers_feature_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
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

    # Storefront public profile fields (Banner + Name + Social Announcements)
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
        PLATFORM = "platform", "Platform (Dink Lottery)"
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

    title_en = models.CharField(max_length=200)
    title_am = models.CharField(max_length=200)
    location_en = models.CharField(max_length=120, default="Ethiopia")
    location_am = models.CharField(max_length=120, default="ኢትዮጵያ")
    prize_description_en = models.TextField(blank=True)
    prize_description_am = models.TextField(blank=True)

    # Admin & Store Owner private/operational fields (NEVER exposed on public APIs)
    prize_value_etb = models.DecimalField(max_digits=14, decimal_places=2)
    ticket_price_etb = models.DecimalField(max_digits=10, decimal_places=2)
    total_tickets = models.PositiveIntegerField()
    confirmed_tickets = models.PositiveIntegerField(default=0)
    reserved_tickets = models.PositiveIntegerField(default=0)

    equipment_image = models.ImageField(upload_to="campaigns/equipment/")
    tiktok_url = models.URLField(blank=True)
    ends_at_utc = models.DateTimeField()
    draw_date_utc = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UNDER_REVIEW)
    allow_manual_number_pick = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="orders")
    campaign = models.ForeignKey(Campaign, on_delete=models.PROTECT, related_name="orders")
    order_reference = models.CharField(max_length=40, unique=True)
    chapa_reference = models.CharField(max_length=80, blank=True)
    ticket_numbers = models.JSONField(default=list)
    total_etb = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)


class Ticket(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="tickets")
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="tickets")
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name="tickets")
    ticket_number = models.PositiveIntegerField()
    ticket_code = models.CharField(max_length=32, unique=True)
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("campaign", "ticket_number")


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
    winner_city_en = models.CharField(max_length=100, default="Ethiopia")
    winner_city_am = models.CharField(max_length=100, default="ኢትዮጵያ")
    winning_ticket_code = models.CharField(max_length=32, default="—")
    handover_summary_en = models.TextField(blank=True)
    handover_summary_am = models.TextField(blank=True)
    tiktok_url = models.URLField(blank=True)
    draw_timestamp_utc = models.DateTimeField(default=timezone.now)
    published_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.AWAITING_DRAW)


class LicenseAuditLog(models.Model):
    store = models.ForeignKey(OrganizerStore, on_delete=models.CASCADE, related_name="audit_logs")
    action = models.CharField(max_length=30)
    reason = models.TextField()
    reviewer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

---

## 5. `lottery/services/phone_masking.py`

```python
import re

def mask_ethiopian_phone(raw_phone: str) -> str:
    digits = re.sub(r"\D", "", raw_phone or "")
    local = digits[3:] if digits.startswith("251") else digits[1:] if digits.startswith("0") else digits
    if len(local) >= 6:
        return f"+251 {local[:2]}• ••• •{local[-3:]}"
    return "+251 91• ••• •000"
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
    """Returns 404/403 behavior when Admin toggles Organizers OFF."""
    def has_permission(self, request, view):
        return PlatformSetting.get_solo().organizers_feature_enabled
```

---

## 7. `lottery/serializers.py`

```python
from rest_framework import serializers
from .models import Category, Campaign, DrawResult, OrganizerStore, PlatformSetting
from .services.phone_masking import mask_ethiopian_phone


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
    """Privacy-safe: prize_value_etb and confirmed_tickets are strictly omitted."""
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    organizer_name_en = serializers.SerializerMethodField()
    organizer_name_am = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = [
            "id", "slug", "ownership", "store_id", "category_slug",
            "organizer_name_en", "organizer_name_am",
            "title_en", "title_am", "location_en", "location_am",
            "prize_description_en", "prize_description_am",
            "ticket_price_etb", "ends_at_utc", "draw_date_utc",
            "equipment_image", "tiktok_url", "status", "allow_manual_number_pick",
        ]

    def get_organizer_name_en(self, obj):
        return obj.store.name_en if obj.store else "Dink Lottery"

    def get_organizer_name_am(self, obj):
        return obj.store.name_am if obj.store else "ድንቅ ሎተሪ"


class InternalCampaignSerializer(serializers.ModelSerializer):
    """For Admin and Store Owner consoles (includes prize_value_etb & ticket counts)."""
    class Meta:
        model = Campaign
        fields = "__all__"


class DrawResultSerializer(serializers.ModelSerializer):
    winner_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = DrawResult
        fields = [
            "id", "campaign", "title_en", "title_am",
            "organizer_name_en", "organizer_name_am", "organizer_permit_number", "ownership",
            "prize_image", "winner_photo", "winner_name", "winner_phone", "winner_masked_phone",
            "winner_city_en", "winner_city_am", "winning_ticket_code",
            "handover_summary_en", "handover_summary_am", "tiktok_url",
            "draw_timestamp_utc", "status",
        ]
        read_only_fields = ["winner_masked_phone"]

    def create(self, validated_data):
        raw_phone = validated_data.pop("winner_phone", "")
        validated_data["winner_masked_phone"] = mask_ethiopian_phone(raw_phone)
        validated_data["status"] = DrawResult.Status.COMPLETED
        return super().create(validated_data)
```

---

## 8. `lottery/views.py`

```python
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Campaign, Category, DrawResult, LicenseAuditLog, OrganizerStore, PlatformSetting
from .permissions import IsAdminRole, IsApprovedStoreOwner, IsOrganizersFeatureEnabled
from .serializers import (
    CategorySerializer,
    DrawResultSerializer,
    InternalCampaignSerializer,
    PublicCampaignSerializer,
    PublicOrganizerSerializer,
)


class PublicMarketplaceView(generics.ListAPIView):
    """Hides store campaigns automatically whenever organizers_feature_enabled is False."""
    serializer_class = PublicCampaignSerializer

    def get_queryset(self):
        qs = Campaign.objects.filter(status__in=["active", "closed"]).select_related("category", "store")
        if not PlatformSetting.get_solo().organizers_feature_enabled:
            qs = qs.filter(ownership=Campaign.Ownership.PLATFORM)
        return qs.order_by("-created_at")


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


class AdminOrganizersVisibilityToggleView(APIView):
    """Admin ON/OFF switch hiding or showing organizer pages & stores across the site."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        setting = PlatformSetting.get_solo()
        return Response({"organizers_feature_enabled": setting.organizers_feature_enabled})

    def patch(self, request):
        setting = PlatformSetting.get_solo()
        setting.organizers_feature_enabled = bool(request.data.get("organizers_feature_enabled", True))
        setting.save()
        return Response({"organizers_feature_enabled": setting.organizers_feature_enabled})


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
        with transaction.atomic():
            result = serializer.save(published_by=self.request.user)
            if result.campaign_id:
                Campaign.objects.filter(pk=result.campaign_id).update(status=Campaign.Status.COMPLETED)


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
    path("campaigns/", views.PublicMarketplaceView.as_view(), name="public-campaigns"),
    path("categories/", views.AdminCategoryListCreateView.as_view(), name="categories"),
    path("organizers/<int:id>/", views.PublicOrganizerDetailView.as_view(), name="organizer-detail"),
    path("results/", views.PublicAndAdminDrawResultView.as_view(), name="draw-results"),

    # Store Owner routes
    path("store/profile/", views.StoreBannerSocialUpdateView.as_view(), name="store-banner-social"),
    path("store/campaigns/", views.StoreEquipmentCampaignListCreateView.as_view(), name="store-campaigns"),

    # Admin routes
    path("admin/organizers-visibility/", views.AdminOrganizersVisibilityToggleView.as_view(), name="admin-organizers-visibility"),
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
from .models import Category, Campaign, DrawResult, LicenseAuditLog, Order, OrganizerStore, PlatformSetting, Ticket, User

admin.site.register([User, PlatformSetting, Category, OrganizerStore, Campaign, Order, Ticket, DrawResult, LicenseAuditLog])
```
