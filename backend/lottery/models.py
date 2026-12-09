import secrets

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    def create_user(self, phone_e164, full_name, password=None, role="customer"):
        if not phone_e164:
            raise ValueError("An Ethiopian +251 phone number is required.")
        user = self.model(phone_e164=phone_e164, full_name=full_name, role=role)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, phone_e164, full_name, password=None):
        user = self.create_user(phone_e164, full_name, password, User.Role.ADMIN)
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

    def __str__(self) -> str:
        return self.phone_e164


class OTPChallenge(models.Model):
    phone_e164 = models.CharField(max_length=20)
    code_hash = models.CharField(max_length=128)
    purpose = models.CharField(max_length=20, default="login")
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def is_valid(self):
        return self.consumed_at is None and self.expires_at > timezone.now()

    def __str__(self) -> str:
        return f"{self.phone_e164} ({self.purpose})"


class PlatformSetting(models.Model):
    organizers_feature_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        setting, _ = cls.objects.get_or_create(pk=1)
        return setting

    def __str__(self) -> str:
        return "Platform settings"


class Category(models.Model):
    slug = models.SlugField(max_length=60, unique=True)
    label_en = models.CharField(max_length=100)
    label_am = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.label_en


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
    city_en = models.CharField(max_length=100, default="Ethiopia")
    city_am = models.CharField(max_length=100, default="ኢትዮጵያ")
    owner_photo = models.ImageField(upload_to="organizers/portraits/", blank=True, null=True)
    cover_banner = models.ImageField(upload_to="organizers/banners/", blank=True, null=True)
    bio_en = models.TextField(blank=True)
    bio_am = models.TextField(blank=True)
    tiktok_url = models.URLField(blank=True)
    telegram_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    website_url = models.URLField(blank=True)
    status = models.CharField(max_length=25, choices=StoreStatus.choices, default=StoreStatus.SUBMITTED)
    license_status = models.CharField(max_length=25, choices=LicenseStatus.choices, default=LicenseStatus.SUBMITTED)
    license_number = models.CharField(max_length=80)
    issuing_authority_en = models.CharField(max_length=160)
    issuing_authority_am = models.CharField(max_length=160)
    license_issue_date = models.DateField()
    license_expiry_date = models.DateField()
    rental_plan_name = models.CharField(max_length=80)
    rental_amount_etb = models.DecimalField(max_digits=12, decimal_places=2)
    per_equipment_fee_percent = models.DecimalField(max_digits=5, decimal_places=2, default=5)
    rental_paid = models.BooleanField(default=False)
    agreed_to_platform_fees = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.name_en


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
    slug = models.SlugField(max_length=220, unique=True)
    ownership = models.CharField(max_length=16, choices=Ownership.choices, default=Ownership.PLATFORM)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="campaigns")
    title_en = models.CharField(max_length=200)
    title_am = models.CharField(max_length=200)
    location_en = models.CharField(max_length=120, default="Ethiopia")
    location_am = models.CharField(max_length=120, default="ኢትዮጵያ")
    prize_description_en = models.TextField(blank=True)
    prize_description_am = models.TextField(blank=True)
    prize_value_etb = models.DecimalField(max_digits=14, decimal_places=2)
    ticket_price_etb = models.DecimalField(max_digits=10, decimal_places=2)
    total_tickets = models.PositiveIntegerField()
    confirmed_tickets = models.PositiveIntegerField(default=0)
    reserved_tickets = models.PositiveIntegerField(default=0)
    equipment_image = models.ImageField(upload_to="campaigns/equipment/", blank=True)
    image_url = models.TextField(blank=True)
    tiktok_url = models.URLField(blank=True)
    ends_at_utc = models.DateTimeField()
    draw_date_utc = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UNDER_REVIEW)
    allow_manual_number_pick = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["status", "created_at"], name="campaign_status_date_idx"),
            models.Index(fields=["category", "status"], name="campaign_category_status_idx"),
        ]

    def __str__(self) -> str:
        return self.title_en


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="orders")
    campaign = models.ForeignKey(Campaign, on_delete=models.PROTECT, related_name="orders")
    order_reference = models.CharField(max_length=40, unique=True)
    chapa_reference = models.CharField(max_length=80, blank=True)
    payment_method = models.CharField(max_length=40, blank=True)
    checkout_url = models.URLField(max_length=500, blank=True)
    ticket_numbers = models.JSONField(default=list)
    total_etb = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["chapa_reference"], name="order_payment_ref_idx"),
            models.Index(fields=["status", "created_at"], name="order_payment_status_idx"),
            models.Index(fields=["user", "created_at"], name="order_user_date_idx"),
        ]

    def __str__(self) -> str:
        return self.order_reference


class Ticket(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="tickets")
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="tickets")
    owner = models.ForeignKey(User, on_delete=models.PROTECT, related_name="tickets")
    ticket_number = models.PositiveIntegerField()
    ticket_code = models.CharField(max_length=32, unique=True)
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("campaign", "ticket_number"), name="unique_campaign_ticket_number")
        ]
        indexes = [
            models.Index(fields=["owner", "purchased_at"], name="ticket_owner_date_idx"),
        ]

    def __str__(self) -> str:
        return self.ticket_code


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

    class Meta:
        indexes = [
            models.Index(fields=["campaign", "status"], name="draw_lottery_status_idx"),
            models.Index(fields=["draw_timestamp_utc"], name="draw_date_idx"),
        ]

    def __str__(self) -> str:
        return self.title_en


class LicenseAuditLog(models.Model):
    store = models.ForeignKey(OrganizerStore, on_delete=models.CASCADE, related_name="audit_logs")
    action = models.CharField(max_length=30)
    reason = models.TextField()
    reviewer = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.action
