from rest_framework.permissions import BasePermission

from .models import PlatformSetting, User


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.ADMIN
        )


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
    def has_permission(self, request, view):
        return PlatformSetting.get_solo().organizers_feature_enabled
