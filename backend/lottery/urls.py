from django.urls import path

from . import views

urlpatterns = [
    path("auth/request-otp/", views.RequestOTPView.as_view(), name="request-otp"),
    path("auth/verify-otp/", views.VerifyOTPView.as_view(), name="verify-otp"),
    path("auth/login/", views.PasswordLoginView.as_view(), name="password-login"),
    path("campaigns/", views.PublicMarketplaceView.as_view(), name="public-campaigns"),
    path("me/orders/", views.CustomerOrderListView.as_view(), name="my-orders"),
    path("me/tickets/", views.CustomerTicketListView.as_view(), name="my-tickets"),
    path("categories/", views.AdminCategoryListCreateView.as_view(), name="categories"),
    path("organizers/<int:id>/", views.PublicOrganizerDetailView.as_view(), name="organizer-detail"),
    path("results/", views.PublicAndAdminDrawResultView.as_view(), name="draw-results"),
    path("store/profile/", views.StoreBannerSocialUpdateView.as_view(), name="store-banner-social"),
    path("store/campaigns/", views.StoreEquipmentCampaignListCreateView.as_view(), name="store-campaigns"),
    path("admin/campaigns/", views.AdminPlatformCampaignCreateView.as_view(), name="admin-platform-campaigns"),
    path("admin/organizers-visibility/", views.AdminOrganizersVisibilityToggleView.as_view(), name="admin-organizers-visibility"),
    path("admin/stores/<int:store_id>/review/", views.AdminLicenseReviewView.as_view(), name="admin-license-review"),
    path("payments/methods/", views.ChapaPaymentMethodsView.as_view(), name="payment-methods"),
    path("payments/orders/", views.ChapaOrderCreateView.as_view(), name="payment-order-create"),
    path("payments/initialize/", views.ChapaInitializeView.as_view(), name="payment-initialize"),
    path("payments/verify/", views.ChapaPaymentVerifyView.as_view(), name="payment-verify"),
    path("payments/webhook/", views.ChapaWebhookView.as_view(), name="payment-webhook"),
]
