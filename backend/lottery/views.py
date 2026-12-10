import hashlib
import logging
import secrets
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.utils.text import slugify
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    Campaign, Category, DrawResult, LicenseAuditLog, OTPChallenge,
    OrganizerStore, Order, PlatformSetting, Ticket, User,
)
from .permissions import IsAdminRole, IsApprovedStoreOwner, IsOrganizersFeatureEnabled
from .serializers import (
    CategorySerializer, DrawResultSerializer, InternalCampaignSerializer,
    PublicCampaignSerializer, PublicOrganizerSerializer, CustomerOrderSerializer,
    CustomerTicketSerializer,
)
from .services.chapa import (
    ChapaError, available_payment_methods, initialize_payment, verify_payment,
    verify_webhook_signature,
)
from .services.smshub import SMSHubError, send_otp, send_ticket_confirmation

logger = logging.getLogger(__name__)


def _phone(value):
    digits = "".join(character for character in value or "" if character.isdigit())
    if digits.startswith("0"):
        digits = "251" + digits[1:]
    if not digits.startswith("251") or len(digits) != 12:
        raise ValueError("Use a valid Ethiopian phone number.")
    return f"+{digits}"


def _tokens(user):
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class RequestOTPView(APIView):
    def post(self, request):
        try:
            phone = _phone(request.data.get("phone"))
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
        code = f"{secrets.randbelow(1_000_000):06d}"
        OTPChallenge.objects.filter(phone_e164=phone, consumed_at__isnull=True).update(
            consumed_at=timezone.now()
        )
        OTPChallenge.objects.create(
            phone_e164=phone,
            code_hash=hashlib.sha256(code.encode()).hexdigest(),
            expires_at=timezone.now() + timedelta(minutes=5),
        )
        try:
            send_otp(phone_e164=phone, code=code)
        except SMSHubError as error:
            logger.error("Unable to deliver OTP to %s: %s", phone, error)
            OTPChallenge.objects.filter(phone_e164=phone, code_hash=hashlib.sha256(code.encode()).hexdigest()).update(
                consumed_at=timezone.now()
            )
            return Response({"detail": "Unable to send the verification code."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({"detail": "OTP issued."}, status=status.HTTP_201_CREATED)


class VerifyOTPView(APIView):
    def post(self, request):
        try:
            phone = _phone(request.data.get("phone"))
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
        code = str(request.data.get("code", ""))
        challenge = OTPChallenge.objects.filter(
            phone_e164=phone, consumed_at__isnull=True
        ).order_by("-created_at").first()
        if not challenge or not challenge.is_valid() or challenge.attempts >= 5:
            return Response({"detail": "OTP is invalid or expired."}, status=status.HTTP_400_BAD_REQUEST)
        challenge.attempts += 1
        if not secrets.compare_digest(challenge.code_hash, hashlib.sha256(code.encode()).hexdigest()):
            challenge.save(update_fields=["attempts"])
            return Response({"detail": "OTP is invalid or expired."}, status=status.HTTP_400_BAD_REQUEST)
        challenge.consumed_at = timezone.now()
        challenge.save(update_fields=["attempts", "consumed_at"])
        user, created = User.objects.get_or_create(
            phone_e164=phone,
            defaults={"full_name": request.data.get("full_name", "KOKO Lottery customer")},
        )
        password = request.data.get("password")
        should_set_password = bool(password) and (
            created or not user.has_usable_password()
        )
        if should_set_password:
            user.set_password(str(password))
        user.phone_verified = True
        if request.data.get("full_name"):
            user.full_name = str(request.data["full_name"]).strip()
        update_fields = ["phone_verified", "full_name"]
        if should_set_password:
            update_fields.append("password")
        user.save(update_fields=update_fields)
        return Response({
            "user": {
                "id": user.id,
                "phone_e164": user.phone_e164,
                "full_name": user.full_name,
                "role": user.role,
            },
            **_tokens(user),
        })


class PasswordLoginView(APIView):
    def post(self, request):
        try:
            phone = _phone(request.data.get("phone"))
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(phone_e164=phone).first()
        if not user or not user.is_active or not user.check_password(str(request.data.get("password", ""))):
            return Response({"detail": "Invalid phone number or password."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response({
            "user": {
                "id": user.id,
                "phone_e164": user.phone_e164,
                "full_name": user.full_name,
                "role": user.role,
            },
            **_tokens(user),
        })


class PublicMarketplaceView(generics.ListAPIView):
    serializer_class = PublicCampaignSerializer

    def get_queryset(self):
        queryset = Campaign.objects.filter(
            status__in=[Campaign.Status.ACTIVE, Campaign.Status.CLOSED]
        ).select_related("category", "store")
        if not PlatformSetting.get_solo().organizers_feature_enabled:
            queryset = queryset.filter(ownership=Campaign.Ownership.PLATFORM)
        return queryset.order_by("-created_at")


class CustomerOrderListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CustomerOrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).select_related("campaign").order_by("-created_at")


class CustomerTicketListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CustomerTicketSerializer

    def get_queryset(self):
        return Ticket.objects.filter(owner=self.request.user).select_related(
            "campaign", "campaign__store", "order"
        ).order_by("-purchased_at")


class PublicOrganizerDetailView(generics.RetrieveAPIView):
    permission_classes = [IsOrganizersFeatureEnabled]
    serializer_class = PublicOrganizerSerializer
    queryset = OrganizerStore.objects.filter(status=OrganizerStore.StoreStatus.ACTIVE)
    lookup_field = "id"


class StoreBannerSocialUpdateView(APIView):
    permission_classes = [IsApprovedStoreOwner]

    def patch(self, request):
        store = request.user.store
        fields = [
            "cover_banner", "bio_en", "bio_am", "tiktok_url", "telegram_url",
            "instagram_url", "website_url",
        ]
        for field in fields:
            if field in request.data:
                setattr(store, field, request.data[field])
        store.save(update_fields=[field for field in fields if field in request.data])
        return Response(PublicOrganizerSerializer(store).data)


class StoreEquipmentCampaignListCreateView(generics.ListCreateAPIView):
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
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response({"organizers_feature_enabled": PlatformSetting.get_solo().organizers_feature_enabled})

    def patch(self, request):
        if "organizers_feature_enabled" not in request.data:
            return Response({"detail": "organizers_feature_enabled is required."}, status=status.HTTP_400_BAD_REQUEST)
        setting = PlatformSetting.get_solo()
        setting.organizers_feature_enabled = bool(request.data["organizers_feature_enabled"])
        setting.save(update_fields=["organizers_feature_enabled", "updated_at"])
        return Response({"organizers_feature_enabled": setting.organizers_feature_enabled})


class AdminCategoryListCreateView(generics.ListCreateAPIView):
    queryset = Category.objects.all().order_by("id")
    serializer_class = CategorySerializer

    def get_permissions(self):
        return [IsAdminRole()] if self.request.method == "POST" else []


class AdminPlatformCampaignCreateView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        title_en = str(request.data.get("title_en", "")).strip()
        title_am = str(request.data.get("title_am", "")).strip() or title_en
        if not title_en:
            return Response(
                {"detail": "An English campaign title is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            prize_value = Decimal(str(request.data.get("prize_value_etb", "0")))
            ticket_price = Decimal(str(request.data.get("ticket_price_etb")))
            total_tickets = int(request.data.get("total_tickets"))
        except (InvalidOperation, TypeError, ValueError):
            return Response(
                {"detail": "Prize value, ticket price, and ticket count must be numbers."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if (
            not prize_value.is_finite()
            or not ticket_price.is_finite()
            or prize_value < 0
            or ticket_price <= 0
            or total_tickets < 1
            or total_tickets > 1_000_000
        ):
            return Response(
                {"detail": "Enter a positive ticket price and a ticket count between 1 and 1000000."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ends_at = parse_datetime(str(request.data.get("ends_at_utc", "")))
        if ends_at is None:
            ends_at = timezone.now() + timedelta(days=14)
        elif timezone.is_naive(ends_at):
            ends_at = timezone.make_aware(ends_at, timezone.get_current_timezone())
        category_slug = slugify(str(request.data.get("category_slug", "")))[:60] or "general"
        category_label_en = str(request.data.get("category_label_en", "")).strip() or category_slug
        category_label_am = str(request.data.get("category_label_am", "")).strip() or category_label_en
        category, _ = Category.objects.get_or_create(
            slug=category_slug,
            defaults={"label_en": category_label_en, "label_am": category_label_am},
        )
        base_slug = slugify(title_en)[:180] or "draw"
        slug = base_slug
        suffix = 2
        while Campaign.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{suffix}"
            suffix += 1
        campaign = Campaign.objects.create(
            slug=slug,
            ownership=Campaign.Ownership.PLATFORM,
            category=category,
            title_en=title_en,
            title_am=title_am,
            prize_description_en="Official KOKO Lottery prize draw with Chapa ETB checkout.",
            prize_description_am="የኮኮ ሎተሪ ይፋዊ የሽልማት ዕጣ በቻፓ ክፍያ።",
            prize_value_etb=prize_value,
            ticket_price_etb=ticket_price,
            total_tickets=total_tickets,
            equipment_image="",
            image_url=str(request.data.get("image_url", "")).strip(),
            tiktok_url=str(request.data.get("tiktok_url", "")).strip(),
            ends_at_utc=ends_at,
            draw_date_utc=ends_at + timedelta(hours=2),
            status=Campaign.Status.ACTIVE,
        )
        return Response(
            PublicCampaignSerializer(campaign, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class PublicAndAdminDrawResultView(generics.ListCreateAPIView):
    queryset = DrawResult.objects.all().order_by("-draw_timestamp_utc")
    serializer_class = DrawResultSerializer

    def get_permissions(self):
        return [IsAdminRole()] if self.request.method == "POST" else []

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
        reason = str(request.data.get("reason", "")).strip()
        if decision not in dict(OrganizerStore.LicenseStatus.choices) or not reason:
            return Response({"detail": "A valid decision and written reason are required."}, status=status.HTTP_400_BAD_REQUEST)
        store.license_status = decision
        if decision == OrganizerStore.LicenseStatus.APPROVED:
            store.status = OrganizerStore.StoreStatus.ACTIVE if store.rental_paid else OrganizerStore.StoreStatus.PENDING_APPROVAL
        elif decision == OrganizerStore.LicenseStatus.REVOKED:
            store.status = OrganizerStore.StoreStatus.RESTRICTED
            Campaign.objects.filter(store=store).update(status=Campaign.Status.CLOSED)
        else:
            store.status = decision
        store.save(update_fields=["license_status", "status"])
        LicenseAuditLog.objects.create(store=store, action=decision, reason=reason, reviewer=request.user)
        return Response({"status": store.status, "license_status": store.license_status})


def _lock_active_campaign(campaign_id):
    lookup = "" if campaign_id is None else str(campaign_id).strip()
    queryset = Campaign.objects.select_for_update()
    if lookup.isdigit():
        campaign = queryset.filter(
            pk=int(lookup), status=Campaign.Status.ACTIVE
        ).first()
        if campaign:
            return campaign
    if lookup:
        campaign = queryset.filter(
            slug=lookup, status=Campaign.Status.ACTIVE
        ).first()
        if campaign:
            return campaign
    raise Campaign.DoesNotExist


PENDING_ORDER_HOLD = timedelta(minutes=30)


def _same_ticket_selection(stored, requested):
    return sorted(stored or []) == sorted(requested or [])


def _pending_ticket_count(campaign):
    held = 0
    for numbers in Order.objects.filter(
        campaign=campaign, status=Order.Status.PENDING
    ).values_list("ticket_numbers", flat=True):
        held += len(numbers or [])
    return held


def _release_pending_order(order):
    order.status = Order.Status.FAILED
    order.save(update_fields=["status"])


def _create_payment_order(*, user, campaign_id, ticket_numbers, quantity):
    if not isinstance(ticket_numbers, list) or any(
        type(number) is not int or number < 1 for number in ticket_numbers
    ):
        return None, Response(
            {"detail": "ticket_numbers must contain positive integers."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if len(set(ticket_numbers)) != len(ticket_numbers):
        return None, Response(
            {"detail": "ticket_numbers must contain unique positive integers."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if ticket_numbers:
        count = len(ticket_numbers)
    else:
        if type(quantity) is not int or quantity < 1 or quantity > 10:
            return None, Response(
                {"detail": "quantity must be between 1 and 10."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        count = quantity
    if count > 10:
        return None, Response(
            {"detail": "A maximum of 10 tickets can be purchased at once."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        with transaction.atomic():
            campaign = _lock_active_campaign(campaign_id)
            if ticket_numbers and any(
                number > campaign.total_tickets for number in ticket_numbers
            ):
                return None, Response(
                    {"detail": "A ticket number is outside the campaign range."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            now = timezone.now()
            reusable = None
            pending_orders = Order.objects.select_for_update().filter(
                campaign=campaign, status=Order.Status.PENDING
            )
            for pending in pending_orders:
                mine = pending.user_id == user.id
                same_selection = (
                    _same_ticket_selection(pending.ticket_numbers, ticket_numbers)
                    if ticket_numbers
                    else len(pending.ticket_numbers or []) == count
                )
                expired = pending.created_at <= now - PENDING_ORDER_HOLD
                if mine and same_selection:
                    reusable = pending
                    continue
                if not pending.checkout_url and (expired or mine):
                    _release_pending_order(pending)
            campaign.reserved_tickets = _pending_ticket_count(campaign)
            campaign.save(update_fields=["reserved_tickets"])
            if reusable is not None:
                return reusable, None
            remaining = (
                campaign.total_tickets
                - campaign.confirmed_tickets
                - campaign.reserved_tickets
            )
            if count > remaining:
                return None, Response(
                    {"detail": "Not enough tickets available."},
                    status=status.HTTP_409_CONFLICT,
                )
            pending_numbers = Order.objects.filter(
                campaign=campaign, status=Order.Status.PENDING
            ).values_list("ticket_numbers", flat=True)
            unavailable = {
                number for group in pending_numbers for number in group
            }
            unavailable.update(
                Ticket.objects.filter(campaign=campaign).values_list(
                    "ticket_number", flat=True
                )
            )
            if ticket_numbers:
                if unavailable.intersection(ticket_numbers):
                    return None, Response(
                        {"detail": "One or more selected tickets are unavailable."},
                        status=status.HTTP_409_CONFLICT,
                    )
                assigned_numbers = ticket_numbers
            else:
                assigned_numbers = []
                for number in range(1, campaign.total_tickets + 1):
                    if number not in unavailable:
                        assigned_numbers.append(number)
                        if len(assigned_numbers) == count:
                            break
                if len(assigned_numbers) != count:
                    return None, Response(
                        {"detail": "Not enough tickets available."},
                        status=status.HTTP_409_CONFLICT,
                    )
            order = Order.objects.create(
                user=user,
                campaign=campaign,
                order_reference=f"DINK-{secrets.token_hex(6).upper()}",
                ticket_numbers=assigned_numbers,
                total_etb=campaign.ticket_price_etb * count,
            )
            campaign.reserved_tickets += count
            campaign.save(update_fields=["reserved_tickets"])
    except Campaign.DoesNotExist:
        return None, Response(
            {"detail": "Campaign not found or is not active."},
            status=status.HTTP_404_NOT_FOUND,
        )
    return order, None


class ChapaPaymentMethodsView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        try:
            return Response({"methods": available_payment_methods()})
        except ChapaError as error:
            logger.error("Unable to load configured Chapa methods: %s", error)
            return Response(
                {"detail": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE
            )


class ChapaOrderCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order, error_response = _create_payment_order(
            user=request.user,
            campaign_id=request.data.get("campaign_id"),
            ticket_numbers=request.data.get("ticket_numbers", []),
            quantity=request.data.get("quantity"),
        )
        if error_response:
            return error_response
        return Response(
            {
                "order_reference": order.order_reference,
                "ticket_numbers": order.ticket_numbers,
                "total_etb": order.total_etb,
                "currency": "ETB",
            },
            status=status.HTTP_201_CREATED,
        )


class ChapaInitializeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_reference = request.data.get("order_reference")
        payment_method = str(request.data.get("payment_method", "")).strip().lower()
        if order_reference:
            order = Order.objects.filter(
                order_reference=order_reference,
                user=request.user,
                status=Order.Status.PENDING,
            ).select_related("campaign").first()
            if not order:
                return Response(
                    {"detail": "Pending order not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            try:
                enabled_methods = {
                    method["id"] for method in available_payment_methods()
                }
            except ChapaError as error:
                return Response(
                    {"detail": str(error)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            if payment_method not in enabled_methods:
                return Response(
                    {"detail": "Select an available payment method."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if order.payment_method and order.payment_method != payment_method:
                if order.checkout_url:
                    return Response(
                        {"detail": "This order is already associated with another method."},
                        status=status.HTTP_409_CONFLICT,
                    )
            order.payment_method = payment_method
            if order.checkout_url:
                return Response(
                    {
                        "order_reference": order.order_reference,
                        "checkout_url": order.checkout_url,
                    }
                )
            order.save(update_fields=["payment_method"])
        else:
            order, error_response = _create_payment_order(
                user=request.user,
                campaign_id=request.data.get("campaign_id"),
                ticket_numbers=request.data.get("ticket_numbers", []),
                quantity=request.data.get("quantity"),
            )
            if error_response:
                return error_response

        tx_ref = order.order_reference
        if len(tx_ref) > 20:
            tx_ref = f"DINK-{secrets.token_hex(6).upper()}"
        name_parts = (request.user.full_name or "Customer").split()
        digits = "".join(
            character for character in request.user.phone_e164 if character.isdigit()
        )
        try:
            payment = initialize_payment(
                amount=order.total_etb,
                email=f"{digits or 'customer'}@customers.dinklottery.et",
                first_name=name_parts[0] if name_parts else "Customer",
                last_name=" ".join(name_parts[1:]) if len(name_parts) > 1 else "Customer",
                phone_number=f"+{digits}" if digits else "",
                tx_ref=tx_ref,
                callback_url=request.build_absolute_uri("/api/v1/payments/webhook/"),
                return_url=(
                    f"{_frontend_base(request)}/?payment_ref={order.order_reference}"
                ),
                payment_method=payment_method or None,
            )
        except (ChapaError, ValueError) as error:
            return Response(
                {"detail": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE
            )
        order.order_reference = tx_ref
        order.chapa_reference = payment.get("chapa_reference") or tx_ref
        order.checkout_url = payment["checkout_url"]
        order.save(update_fields=["order_reference", "payment_method", "chapa_reference", "checkout_url"])
        return Response(
            {
                "order_reference": order.order_reference,
                "checkout_url": order.checkout_url,
            },
            status=status.HTTP_201_CREATED,
        )


def _frontend_base(request):
    configured = settings.FRONTEND_BASE_URL.rstrip("/")
    origin = request.headers.get("Origin", "").rstrip("/")
    if configured.startswith("https://"):
        return configured
    if origin.startswith("https://") and origin in set(settings.CORS_ALLOWED_ORIGINS):
        return origin
    return configured


def _verified_chapa_data(order):
    data = verify_payment(order.chapa_reference or order.order_reference)
    return _verified_chapa_data_from_response(order, data)


def _verified_chapa_data_from_response(order, data):
    try:
        amount = Decimal(str(data.get("amount")))
        etb = Decimal(str(order.total_etb)).quantize(Decimal("0.01"))
        cents = (etb * 100).quantize(Decimal("1"))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise ChapaError("Chapa returned an invalid payment amount.") from error
    reference = data.get("merchant_reference") or data.get("tx_ref")
    stored_chapa_reference = getattr(order, "chapa_reference", "")
    reference_matches = reference == order.order_reference or (
        stored_chapa_reference and data.get("chapa_reference") == stored_chapa_reference
    )
    if (
        not amount.is_finite()
        or str(data.get("status", "")).lower() != "success"
        or amount not in {etb, cents}
        or str(data.get("currency", "")).upper() != "ETB"
        or not reference_matches
    ):
        raise ChapaError("Chapa payment details do not match this order.")
    return data


def _confirm_paid_order(order_reference):
    with transaction.atomic():
        order = get_object_or_404(
            Order.objects.select_for_update().select_related("campaign", "user"),
            order_reference=order_reference,
        )
        if order.status == Order.Status.PAID:
            return order, False
        ticket_numbers = order.ticket_numbers
        if Ticket.objects.filter(
            campaign=order.campaign, ticket_number__in=ticket_numbers
        ).exists():
            raise ChapaError("Ticket numbers are already sold.")
        Ticket.objects.bulk_create(
            [
                Ticket(
                    order=order,
                    campaign=order.campaign,
                    owner=order.user,
                    ticket_number=number,
                    ticket_code=f"DINK-{secrets.token_hex(8).upper()}",
                )
                for number in ticket_numbers
            ]
        )
        order.status = Order.Status.PAID
        order.campaign.confirmed_tickets += len(ticket_numbers)
        order.campaign.reserved_tickets = max(
            0, order.campaign.reserved_tickets - len(ticket_numbers)
        )
        order.campaign.save(
            update_fields=["confirmed_tickets", "reserved_tickets"]
        )
        order.save(update_fields=["status"])
        transaction.on_commit(
            lambda: _send_ticket_sms(order.user.phone_e164, ticket_numbers)
        )
        return order, True


def _fail_payment_order(order_reference):
    with transaction.atomic():
        order = get_object_or_404(
            Order.objects.select_for_update().select_related("campaign"),
            order_reference=order_reference,
        )
        if order.status == Order.Status.PENDING:
            order.status = Order.Status.FAILED
            order.campaign.reserved_tickets = max(
                0, order.campaign.reserved_tickets - len(order.ticket_numbers)
            )
            order.campaign.save(update_fields=["reserved_tickets"])
            order.save(update_fields=["status"])
        return order


class ChapaPaymentVerifyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_reference = str(request.data.get("order_reference", "")).strip()
        order = Order.objects.filter(
            order_reference=order_reference, user=request.user
        ).select_related("campaign").first()
        if not order:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if order.status != Order.Status.PAID:
            try:
                data = verify_payment(order.chapa_reference or order.order_reference)
            except ChapaError as error:
                return Response(
                    {"detail": str(error)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            chapa_status = str(data.get("status", "")).lower()
            if chapa_status == "success":
                try:
                    _verified_chapa_data_from_response(order, data)
                    order, _ = _confirm_paid_order(order.order_reference)
                except ChapaError as error:
                    logger.warning(
                        "Chapa verification did not match order %s: %s",
                        order.order_reference,
                        error,
                    )
                    return Response(
                        {"detail": "Payment verification is still pending."},
                        status=status.HTTP_409_CONFLICT,
                    )
            elif chapa_status in {"failed", "cancelled"}:
                order = _fail_payment_order(order.order_reference)
        return Response(
            {
                "order_reference": order.order_reference,
                "status": order.status,
                "total_etb": order.total_etb,
                "currency": "ETB",
                "campaign_title_en": order.campaign.title_en,
                "campaign_title_am": order.campaign.title_am,
                "ticket_numbers": order.ticket_numbers,
                "user": {
                    "phone_e164": request.user.phone_e164,
                    "full_name": request.user.full_name,
                    "role": request.user.role,
                },
            }
        )


class ChapaWebhookView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        if not verify_webhook_signature(
            request.body,
            request.headers.get("X-Chapa-Signature"),
            request.headers.get("Chapa-Signature"),
        ):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)
        payload = request.data.get("data") if isinstance(request.data.get("data"), dict) else {}
        reference = (
            request.data.get("merchant_reference")
            or request.data.get("tx_ref")
            or payload.get("merchant_reference")
            or payload.get("tx_ref")
        )
        order = Order.objects.filter(order_reference=reference).first()
        if not order:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if order.status == Order.Status.PAID:
            return Response({"status": "accepted"})
        event_status = str(
            payload.get("status") or request.data.get("status") or ""
        ).lower()
        if event_status == "success":
            try:
                _verified_chapa_data(order)
                _confirm_paid_order(order.order_reference)
            except ChapaError as error:
                logger.error(
                    "Unable to verify Chapa webhook for order %s: %s",
                    order.order_reference,
                    error,
                )
                return Response(
                    {"detail": "Payment verification failed."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        elif event_status in {"failed", "cancelled"}:
            _fail_payment_order(order.order_reference)
        return Response({"status": "accepted"})


def _send_ticket_sms(phone_e164, ticket_numbers):
    try:
        send_ticket_confirmation(phone_e164=phone_e164, ticket_numbers=ticket_numbers)
    except SMSHubError as error:
        logger.error("Unable to deliver ticket confirmation to %s: %s", phone_e164, error)
