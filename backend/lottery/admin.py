from django.contrib import admin
from django.contrib.admin.forms import AdminAuthenticationForm

from .models import (
    Category, Campaign, DrawResult, LicenseAuditLog, Order, OrganizerStore,
    OTPChallenge, PlatformSetting, Ticket, User,
)


class PhoneAdminAuthenticationForm(AdminAuthenticationForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["username"].label = "Phone number"
        self.fields["username"].widget.attrs["placeholder"] = "+2519XXXXXXXX"


admin.site.login_form = PhoneAdminAuthenticationForm

admin.site.register([
    User, OTPChallenge, PlatformSetting, Category, OrganizerStore, Campaign,
    Order, Ticket, DrawResult, LicenseAuditLog,
])
