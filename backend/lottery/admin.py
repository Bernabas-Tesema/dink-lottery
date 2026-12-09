from django.contrib import admin
from django.contrib.admin.forms import AdminAuthenticationForm
from django.contrib.auth.models import Group

from .models import (
    Category, Campaign, DrawResult, LicenseAuditLog, Order, OrganizerStore,
    OTPChallenge, PlatformSetting, Ticket, User,
)


class PhoneAdminAuthenticationForm(AdminAuthenticationForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["username"].label = "Phone number"
        self.fields["username"].widget.attrs["placeholder"] = "+2519XXXXXXXX"


class LotteryAdmin(admin.ModelAdmin):
    # Jazzmin's change list reads this map while rendering filters.
    filter_input_length = {}


admin.site.login_form = PhoneAdminAuthenticationForm


@admin.register(User)
class UserAdmin(LotteryAdmin):
    list_display = ("phone_e164", "full_name", "role", "is_staff", "phone_verified", "created_at")
    search_fields = ("phone_e164", "full_name")
    list_filter = ("role", "is_staff", "phone_verified")


@admin.register(OTPChallenge)
class OTPChallengeAdmin(LotteryAdmin):
    list_display = ("phone_e164", "purpose", "attempts", "expires_at", "consumed_at")
    search_fields = ("phone_e164",)


@admin.register(PlatformSetting)
class PlatformSettingAdmin(LotteryAdmin):
    list_display = ("organizers_feature_enabled", "updated_at")


@admin.register(Category)
class CategoryAdmin(LotteryAdmin):
    list_display = ("label_en", "label_am", "slug", "created_at")
    search_fields = ("label_en", "label_am", "slug")
    prepopulated_fields = {"slug": ("label_en",)}


@admin.register(OrganizerStore)
class OrganizerStoreAdmin(LotteryAdmin):
    list_display = ("name_en", "status", "license_status", "city_en", "created_at")
    search_fields = ("name_en", "license_number", "slug")
    list_filter = ("status", "license_status")


@admin.register(Campaign)
class CampaignAdmin(LotteryAdmin):
    list_display = ("title_en", "category", "status", "ticket_price_etb", "total_tickets", "draw_date_utc")
    search_fields = ("title_en", "title_am", "slug")
    list_filter = ("status", "ownership", "category")


@admin.register(Order)
class OrderAdmin(LotteryAdmin):
    list_display = ("order_reference", "user", "campaign", "total_etb", "status", "created_at")
    search_fields = ("order_reference", "chapa_reference", "user__phone_e164")
    list_filter = ("status",)


@admin.register(Ticket)
class TicketAdmin(LotteryAdmin):
    list_display = ("ticket_code", "ticket_number", "campaign", "owner", "purchased_at")
    search_fields = ("ticket_code", "owner__phone_e164")


@admin.register(DrawResult)
class DrawResultAdmin(LotteryAdmin):
    list_display = ("title_en", "status", "winner_name", "winning_ticket_code", "draw_timestamp_utc")
    search_fields = ("title_en", "winner_name", "winning_ticket_code")
    list_filter = ("status",)


@admin.register(LicenseAuditLog)
class LicenseAuditLogAdmin(LotteryAdmin):
    list_display = ("action", "store", "reviewer", "created_at")
    search_fields = ("action", "reason")


admin.site.unregister(Group)


@admin.register(Group)
class GroupAdmin(LotteryAdmin):
    list_display = ("name",)
    search_fields = ("name",)
    filter_horizontal = ("permissions",)
