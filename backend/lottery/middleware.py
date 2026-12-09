import logging
import traceback

from django.http import HttpResponse
from django.utils.html import escape

logger = logging.getLogger(__name__)


class AdminExceptionMiddleware:
    """Show the real exception on Django admin pages for signed-in staff.

    Production runs with DEBUG off, so a failed Users or Categories click
    otherwise becomes a blank "Server Error (500)" with nothing in the page.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_exception(self, request, exception):
        if not request.path.startswith("/admin/"):
            return None
        detail = "".join(
            traceback.format_exception(type(exception), exception, exception.__traceback__)
        )
        logger.error("Django admin request failed: %s\n%s", request.path, detail)
        user = getattr(request, "user", None)
        if not getattr(user, "is_staff", False):
            return None
        body = (
            "<h1>Admin page error</h1>"
            "<p>This screen failed while loading. The details are visible because you are signed in as staff.</p>"
            f"<pre style=\"white-space:pre-wrap\">{escape(detail[-12000:])}</pre>"
        )
        return HttpResponse(body, status=500, content_type="text/html")
