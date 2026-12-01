from django.contrib import admin

from .models import (
    Category, Campaign, DrawResult, LicenseAuditLog, Order, OrganizerStore,
    OTPChallenge, PlatformSetting, Ticket, User,
)

admin.site.register([
    User, OTPChallenge, PlatformSetting, Category, OrganizerStore, Campaign,
    Order, Ticket, DrawResult, LicenseAuditLog,
])
