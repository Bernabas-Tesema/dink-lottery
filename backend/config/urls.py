from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView

urlpatterns = [
    path("", RedirectView.as_view(url="/admin/login/?next=/admin/", permanent=False)),
    path("favicon.ico", RedirectView.as_view(url="/static/vendor/adminlte/img/AdminLTELogo.png", permanent=False)),
    path("accounts/profile/", RedirectView.as_view(url="/admin/", permanent=False)),
    path("profile/", RedirectView.as_view(url="/admin/", permanent=False)),
    path("admin/", admin.site.urls),
    path("api/v1/", include("lottery.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
