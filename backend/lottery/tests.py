import hashlib
import hmac
import os
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from django.core.management import call_command
from django.test import Client, SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from .models import Campaign, Category, OTPChallenge, Order, Ticket, User
from .services.chapa import (
    ChapaError, available_payment_methods, initialize_payment, verify_webhook_signature,
)
from .views import ChapaWebhookView, _verified_chapa_data_from_response


class OTPPasswordTests(TestCase):
    def setUp(self):
        self.phone = "+251911111111"
        self.code = "123456"

    def _verify_otp(self, password):
        OTPChallenge.objects.create(
            phone_e164=self.phone,
            code_hash=hashlib.sha256(self.code.encode()).hexdigest(),
            expires_at=timezone.now() + timedelta(minutes=5),
        )
        return APIClient().post(
            "/api/v1/auth/verify-otp/",
            {"phone": self.phone, "code": self.code, "password": password},
            format="json",
        )

    def test_existing_passwordless_user_can_set_password_through_otp(self):
        User.objects.create_user(
            phone_e164=self.phone,
            full_name="Test Customer",
            password=None,
        )

        verified = self._verify_otp("new-password")
        self.assertEqual(verified.status_code, 200)

        login = APIClient().post(
            "/api/v1/auth/login/",
            {"phone": self.phone, "password": "new-password"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)

    def test_otp_does_not_replace_existing_password(self):
        User.objects.create_user(
            phone_e164=self.phone,
            full_name="Test Customer",
            password="existing-password",
        )

        verified = self._verify_otp("replacement-password")
        self.assertEqual(verified.status_code, 200)

        login = APIClient().post(
            "/api/v1/auth/login/",
            {"phone": self.phone, "password": "existing-password"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)


class ChapaPaymentTests(SimpleTestCase):
    @override_settings(CHAPA_PAYMENT_METHODS="telebirr,cbebirr,telebirr")
    def test_only_configured_methods_are_returned_once(self):
        methods = available_payment_methods()

        self.assertEqual([method["id"] for method in methods], ["telebirr", "cbebirr"])
        self.assertTrue(methods[0]["logo_url"].endswith("telebirr_logo.svg"))

    @override_settings(CHAPA_PAYMENT_METHODS="unsupported-provider")
    def test_unknown_configured_method_is_rejected(self):
        with self.assertRaises(ChapaError):
            available_payment_methods()

    def test_verified_transaction_must_match_order_details(self):
        order = SimpleNamespace(
            order_reference="DINK-TEST",
            total_etb=Decimal("25.00"),
        )
        verified_data = {
            "status": "success",
            "amount": "25.00",
            "currency": "ETB",
            "tx_ref": "DINK-TEST",
        }

        self.assertEqual(
            _verified_chapa_data_from_response(order, verified_data),
            verified_data,
        )
        for field, value in (
            ("amount", "24.99"),
            ("currency", "USD"),
            ("tx_ref", "OTHER-ORDER"),
            ("status", "failed"),
        ):
            with self.subTest(field=field):
                invalid_data = {**verified_data, field: value}
                with self.assertRaises(ChapaError):
                    _verified_chapa_data_from_response(order, invalid_data)

    @override_settings(CHAPA_WEBHOOK_SECRET="webhook-secret")
    def test_webhook_signatures_support_documented_headers(self):
        body = b'{"status":"success"}'
        payload_signature = hmac.new(
            b"webhook-secret", body, hashlib.sha256
        ).hexdigest()
        static_signature = hmac.new(
            b"webhook-secret", b"webhook-secret", hashlib.sha256
        ).hexdigest()

        self.assertTrue(verify_webhook_signature(body, payload_signature))
        self.assertTrue(verify_webhook_signature(body, "", static_signature))
        self.assertFalse(verify_webhook_signature(body, "invalid", "invalid"))

    @override_settings(CHAPA_SECRET_KEY="secret", CHAPA_BASE_URL="https://api.chapa.global/v2")
    @patch("lottery.services.chapa.requests.post")
    def test_chapa_v2_checkout_uses_cents_and_keeps_the_error(self, post):
        post.return_value = SimpleNamespace(
            status_code=401,
            text="unauthorized",
            json=lambda: {
                "status": "error",
                "message": "Invalid API key or User does not exist",
            },
        )
        with self.assertRaises(ChapaError) as caught:
            initialize_payment(
                amount="10.00",
                email="251911000002@customers.dinklottery.et",
                first_name="Customer",
                last_name="Customer",
                tx_ref="DINK-TEST",
                callback_url="https://example.com/api/v1/payments/webhook/",
                return_url="https://example.com/?payment_ref=DINK-TEST",
                payment_method="telebirr",
                phone_number="+251911000002",
            )
        self.assertEqual(str(caught.exception), "Invalid API key or User does not exist")
        sent = post.call_args
        self.assertEqual(sent.args[0], "https://api.chapa.global/v2/payments/hosted")
        self.assertEqual(sent.kwargs["json"]["amount"], 1000)
        self.assertEqual(sent.kwargs["json"]["merchant_reference"], "DINK-TEST")
        self.assertEqual(sent.kwargs["headers"]["Idempotency-Key"], "DINK-TEST")
        self.assertEqual(sent.kwargs["json"]["preferred_payment_methods"], ["telebirr"])


class PublicApiCorsTests(TestCase):
    origin = "https://dink-lottery-1-hdm3.onrender.com"

    def test_marketplace_paths_allow_the_render_frontend(self):
        for path in ("/campaigns/", "/api/v1/campaigns/", "/categories/", "/results/"):
            response = self.client.get(path, HTTP_ORIGIN=self.origin)
            self.assertEqual(response.status_code, 200, path)
            self.assertEqual(response["Access-Control-Allow-Origin"], self.origin, path)

    def test_login_preflight_allows_the_render_frontend(self):
        response = self.client.options(
            "/auth/login/",
            HTTP_ORIGIN=self.origin,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Access-Control-Allow-Origin"], self.origin)

    def test_unknown_origin_is_not_allowed(self):
        response = self.client.get("/campaigns/", HTTP_ORIGIN="https://evil.example")
        self.assertNotIn("Access-Control-Allow-Origin", response)

    def test_site_root_still_opens_admin_login(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login/", response["Location"])


class AdminPagesSmoke(TestCase):
    def test_changelist_and_add_pages_load(self):
        User.objects.create_superuser("+251911000099", "Admin", "pass-1234")
        client = Client()
        self.assertTrue(client.login(username="+251911000099", password="pass-1234"))
        paths = [
            "/admin/",
            "/admin/lottery/user/",
            "/admin/lottery/user/add/",
            "/admin/lottery/category/",
            "/admin/lottery/category/add/",
            "/admin/lottery/campaign/",
            "/admin/lottery/campaign/add/",
            "/admin/lottery/organizerstore/",
            "/admin/lottery/organizerstore/add/",
            "/admin/lottery/order/",
            "/admin/lottery/order/add/",
            "/admin/lottery/ticket/",
            "/admin/lottery/ticket/add/",
            "/admin/lottery/drawresult/",
            "/admin/lottery/drawresult/add/",
            "/admin/lottery/licenseauditlog/",
            "/admin/lottery/otpchallenge/",
            "/admin/lottery/platformsetting/",
            "/admin/lottery/platformsetting/add/",
            "/admin/auth/group/",
        ]
        for path in paths:
            response = client.get(path)
            self.assertEqual(response.status_code, 200, path)

    def test_seed_loads_categories_draws_and_a_result(self):
        from .models import DrawResult

        call_command("seed_lottery")
        call_command("seed_lottery")
        self.assertEqual(Category.objects.count(), 4)
        self.assertEqual(Campaign.objects.filter(status=Campaign.Status.ACTIVE).count(), 3)
        self.assertEqual(DrawResult.objects.filter(status="completed").count(), 1)
        client = Client()
        User.objects.create_superuser("+251911000098", "Admin", "pass-1234")
        self.assertTrue(client.login(username="+251911000098", password="pass-1234"))
        response = client.get("/admin/lottery/campaign/")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Bajaj Boxer")

    def test_staff_admin_error_shows_the_exception(self):
        from django.test import RequestFactory

        from lottery.middleware import AdminExceptionMiddleware

        user = User.objects.create_superuser("+251911000097", "Admin", "pass-1234")
        request = RequestFactory().get("/admin/lottery/category/")
        request.user = user
        response = AdminExceptionMiddleware(lambda req: None).process_exception(
            request, RuntimeError("category list failed")
        )
        self.assertEqual(response.status_code, 500)
        self.assertContains(response, "category list failed", status_code=500)


class AdminEntryTests(TestCase):
    def test_missing_profile_and_favicon_go_to_admin(self):
        client = APIClient()
        self.assertEqual(client.get("/accounts/profile/").status_code, 302)
        self.assertEqual(client.get("/accounts/profile/")["Location"], "/admin/")
        self.assertEqual(client.get("/profile/").status_code, 302)
        self.assertEqual(client.get("/profile/")["Location"], "/admin/")
        favicon = client.get("/favicon.ico")
        self.assertEqual(favicon.status_code, 302)
        self.assertEqual(favicon["Location"], "/static/vendor/adminlte/img/AdminLTELogo.png")


class EnsureAdminTests(TestCase):
    def test_env_phone_and_password_can_log_into_django_admin(self):
        from django.test import Client

        with patch.dict(
            os.environ,
            {
                "DJANGO_SUPERUSER_PHONE": "0979858938",
                "DJANGO_SUPERUSER_PASSWORD": "admin-password",
            },
            clear=False,
        ):
            call_command("ensure_admin")

        user = User.objects.get(phone_e164="+251979858938")
        self.assertTrue(user.is_staff)
        self.assertTrue(user.check_password("admin-password"))

        client = Client()
        logged_in = client.login(username="+251979858938", password="admin-password")
        self.assertTrue(logged_in)
        admin_page = client.get("/admin/")
        self.assertEqual(admin_page.status_code, 200)


class PaymentOrderTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            phone_e164="+251911000001",
            full_name="Admin",
            password="admin-password",
            role=User.Role.ADMIN,
        )
        self.customer = User.objects.create_user(
            phone_e164="+251911000002",
            full_name="Customer",
            password="customer-password",
        )
        self.admin_client = APIClient()
        self.customer_client = APIClient()
        self.admin_client.force_authenticate(self.admin)
        self.customer_client.force_authenticate(self.customer)

    def test_platform_draw_can_be_purchased_and_unknown_ids_do_not_crash(self):
        created = self.admin_client.post(
            "/api/v1/admin/campaigns/",
            {
                "title_en": "Bajaj Boxer",
                "title_am": "ባጃጅ",
                "category_slug": "vehicles",
                "category_label_en": "Vehicles",
                "category_label_am": "ተሽከርካሪዎች",
                "prize_value_etb": "285000",
                "ticket_price_etb": "200",
                "total_tickets": 20,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.content)
        campaign_id = created.json()["id"]

        missing = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": "cmp-plt-123", "ticket_numbers": [1], "quantity": 1},
            format="json",
        )
        self.assertEqual(missing.status_code, 404)

        order = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": campaign_id, "ticket_numbers": [4], "quantity": 1},
            format="json",
        )
        self.assertEqual(order.status_code, 201, order.content)
        self.assertEqual(order.json()["ticket_numbers"], [4])
        self.assertEqual(Order.objects.filter(user=self.customer).count(), 1)

        again = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": campaign_id, "ticket_numbers": [4], "quantity": 1},
            format="json",
        )
        self.assertEqual(again.status_code, 201, again.content)
        self.assertEqual(again.json()["order_reference"], order.json()["order_reference"])
        self.assertEqual(Campaign.objects.get(pk=campaign_id).reserved_tickets, 1)

        changed = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": campaign_id, "ticket_numbers": [5], "quantity": 1},
            format="json",
        )
        self.assertEqual(changed.status_code, 201, changed.content)
        self.assertNotEqual(
            changed.json()["order_reference"], order.json()["order_reference"]
        )
        self.assertEqual(Campaign.objects.get(pk=campaign_id).reserved_tickets, 1)
        self.assertEqual(
            Order.objects.get(order_reference=order.json()["order_reference"]).status,
            Order.Status.FAILED,
        )

    def test_expired_and_stuck_holds_do_not_block_a_new_order(self):
        created = self.admin_client.post(
            "/api/v1/admin/campaigns/",
            {
                "title_en": "Samsung TV",
                "title_am": "ቲቪ",
                "category_slug": "electronics",
                "category_label_en": "Electronics",
                "category_label_am": "ኤሌክትሮኒክስ",
                "prize_value_etb": "65000",
                "ticket_price_etb": "20",
                "total_tickets": 5,
            },
            format="json",
        )
        campaign = Campaign.objects.get(pk=created.json()["id"])
        other = User.objects.create_user(
            phone_e164="+251911000003",
            full_name="Other",
            password="customer-password",
        )
        stale = Order.objects.create(
            user=other,
            campaign=campaign,
            order_reference="DINK-STALE",
            ticket_numbers=[1],
            total_etb=Decimal("20.00"),
        )
        Order.objects.filter(pk=stale.pk).update(
            created_at=timezone.now() - timedelta(minutes=31)
        )
        campaign.reserved_tickets = campaign.total_tickets
        campaign.save(update_fields=["reserved_tickets"])

        order = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": campaign.id, "ticket_numbers": [1], "quantity": 1},
            format="json",
        )
        self.assertEqual(order.status_code, 201, order.content)
        self.assertEqual(order.json()["ticket_numbers"], [1])
        campaign.refresh_from_db()
        self.assertEqual(campaign.reserved_tickets, 1)

    @override_settings(CHAPA_PAYMENT_METHODS="telebirr", FRONTEND_BASE_URL="http://localhost:3000")
    @patch("lottery.views.initialize_payment")
    def test_initialize_uses_https_return_and_a_complete_customer(self, initialize_payment):
        initialize_payment.return_value = {
            "checkout_url": "https://checkout.chapa.co/checkout/test",
            "tx_ref": "DINK-1",
        }
        created = self.admin_client.post(
            "/api/v1/admin/campaigns/",
            {
                "title_en": "Bajaj Boxer",
                "title_am": "ባጃጅ",
                "category_slug": "vehicles",
                "category_label_en": "Vehicles",
                "category_label_am": "ተሽከርካሪ",
                "prize_value_etb": "285000",
                "ticket_price_etb": "200",
                "total_tickets": 20,
            },
            format="json",
        )
        campaign_id = created.json()["id"]
        order = self.customer_client.post(
            "/api/v1/payments/orders/",
            {"campaign_id": campaign_id, "ticket_numbers": [5], "quantity": 1},
            format="json",
        )
        response = self.customer_client.post(
            "/payments/initialize/",
            {
                "order_reference": order.json()["order_reference"],
                "payment_method": "telebirr",
            },
            format="json",
            HTTP_ORIGIN="https://dink-lottery-1-hdm3.onrender.com",
            HTTP_X_FORWARDED_PROTO="https",
        )
        self.assertEqual(response.status_code, 201, response.content)
        sent = initialize_payment.call_args.kwargs
        self.assertEqual(sent["last_name"], "Customer")
        self.assertEqual(sent["email"], "251911000002@customers.dinklottery.et")
        self.assertTrue(sent["callback_url"].startswith("https://"))
        self.assertTrue(
            sent["return_url"].startswith("https://dink-lottery-1-hdm3.onrender.com/")
        )


class ChapaWebhookTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            phone_e164="+251911111111",
            full_name="Test Customer",
            password="test-password",
        )
        category = Category.objects.create(
            slug="test-category",
            label_en="Test",
            label_am="ሙከራ",
        )
        campaign = Campaign.objects.create(
            slug="test-campaign",
            category=category,
            title_en="Test draw",
            title_am="የሙከራ ዕጣ",
            prize_value_etb=Decimal("1000.00"),
            ticket_price_etb=Decimal("10.00"),
            total_tickets=10,
            reserved_tickets=1,
            equipment_image="test-prize.jpg",
            ends_at_utc=timezone.now(),
            draw_date_utc=timezone.now(),
            status=Campaign.Status.ACTIVE,
        )
        self.order = Order.objects.create(
            user=self.user,
            campaign=campaign,
            order_reference="DINK-WEBHOOK-TEST",
            ticket_numbers=[1],
            total_etb=Decimal("10.00"),
        )

    @override_settings(CHAPA_WEBHOOK_SECRET="test-webhook-secret")
    @patch("lottery.views._send_ticket_sms")
    @patch("lottery.views.verify_payment")
    def test_tickets_are_issued_only_after_matching_chapa_verification(
        self, verify_payment_mock, _send_sms_mock
    ):
        factory = APIRequestFactory()
        verified_data = {
            "status": "success",
            "amount": "10.00",
            "currency": "ETB",
            "tx_ref": self.order.order_reference,
        }
        verify_payment_mock.return_value = {
            **verified_data,
            "amount": "9.00",
        }
        request = factory.post(
            "/api/v1/payments/webhook/",
            {"tx_ref": self.order.order_reference, "status": "success"},
            format="json",
        )
        request.META["HTTP_X_CHAPA_SIGNATURE"] = hmac.new(
            b"test-webhook-secret", request.body, hashlib.sha256
        ).hexdigest()

        rejected = ChapaWebhookView.as_view()(request)

        self.assertEqual(rejected.status_code, 503)
        self.assertEqual(Ticket.objects.count(), 0)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.PENDING)

        verify_payment_mock.return_value = verified_data
        request = factory.post(
            "/api/v1/payments/webhook/",
            {"tx_ref": self.order.order_reference, "status": "success"},
            format="json",
        )
        request.META["HTTP_X_CHAPA_SIGNATURE"] = hmac.new(
            b"test-webhook-secret", request.body, hashlib.sha256
        ).hexdigest()

        accepted = ChapaWebhookView.as_view()(request)

        self.assertEqual(accepted.status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.PAID)
        self.assertEqual(Ticket.objects.filter(order=self.order).count(), 1)
