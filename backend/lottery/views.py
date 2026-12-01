import hashlib
import logging
import secrets
from datetime import timedelta

from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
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
from .services.chapa import ChapaError, initialize_payment, verify_webhook_signature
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
        if created and request.data.get("password"):
            user.set_password(str(request.data["password"]))
        user.phone_verified = True
        if request.data.get("full_name"):
            user.full_name = str(request.data["full_name"]).strip()
        update_fields = ["phone_verified", "full_name"]
        if created and request.data.get("password"):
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


class ChapaInitializeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        ticket_numbers = request.data.get("ticket_numbers", [])
        if not isinstance(ticket_numbers, list) or not ticket_numbers:
            return Response({"detail": "ticket_numbers must be a non-empty list."}, status=status.HTTP_400_BAD_REQUEST)
        if len(set(ticket_numbers)) != len(ticket_numbers) or any(
            not isinstance(number, int) or number < 1 for number in ticket_numbers
        ):
            return Response({"detail": "ticket_numbers must contain unique positive integers."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with transaction.atomic():
                campaign = Campaign.objects.select_for_update().get(
                    pk=request.data.get("campaign_id"), status=Campaign.Status.ACTIVE
                )
                if len(ticket_numbers) > campaign.total_tickets - campaign.confirmed_tickets - campaign.reserved_tickets:
                    return Response({"detail": "Not enough tickets available."}, status=status.HTTP_409_CONFLICT)
                if any(number > campaign.total_tickets for number in ticket_numbers):
                    return Response({"detail": "A ticket number is outside the campaign range."}, status=status.HTTP_400_BAD_REQUEST)
                reference = f"DINK-{secrets.token_hex(12).upper()}"
                total = campaign.ticket_price_etb * len(ticket_numbers)
                order = Order.objects.create(
                    user=request.user, campaign=campaign, order_reference=reference,
                    ticket_numbers=ticket_numbers, total_etb=total,
                )
                campaign.reserved_tickets += len(ticket_numbers)
                campaign.save(update_fields=["reserved_tickets"])
        except Campaign.DoesNotExist:
            return Response({"detail": "Campaign not found or is not active."}, status=status.HTTP_404_NOT_FOUND)
        try:
            payment = initialize_payment(
                amount=total, email=request.user.phone_e164 + "@dink.local",
                first_name=request.user.full_name, last_name="",
                tx_ref=reference, callback_url=request.build_absolute_uri("/api/v1/payments/webhook/"),
                return_url=request.build_absolute_uri("/"),
            )
        except (ChapaError, ValueError) as error:
            order.delete()
            Campaign.objects.filter(pk=campaign.pk).update(
                reserved_tickets=F("reserved_tickets") - len(ticket_numbers)
            )
            return Response({"detail": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        order.chapa_reference = payment.get("tx_ref", reference)
        order.save(update_fields=["chapa_reference"])
        return Response({"order_reference": order.order_reference, "checkout_url": payment["checkout_url"]}, status=status.HTTP_201_CREATED)


class ChapaWebhookView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        if not verify_webhook_signature(request.body, request.headers.get("X-Chapa-Signature")):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)
        reference = request.data.get("tx_ref")
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update().select_related("campaign", "user"),
                order_reference=reference,
            )
            if order.status == Order.Status.PAID:
                return Response({"status": "accepted"})
            if request.data.get("status") == "success":
                ticket_numbers = order.ticket_numbers
                if Ticket.objects.filter(campaign=order.campaign, ticket_number__in=ticket_numbers).exists():
                    return Response({"detail": "Ticket numbers are already sold."}, status=status.HTTP_409_CONFLICT)
                Ticket.objects.bulk_create([
                    Ticket(
                        order=order,
                        campaign=order.campaign,
                        owner=order.user,
                        ticket_number=number,
                        ticket_code=f"DINK-{secrets.token_hex(8).upper()}",
                    )
                    for number in ticket_numbers
                ])
                order.status = Order.Status.PAID
                order.campaign.confirmed_tickets += len(ticket_numbers)
                order.campaign.reserved_tickets = max(
                    0, order.campaign.reserved_tickets - len(ticket_numbers)
                )
                order.campaign.save(update_fields=["confirmed_tickets", "reserved_tickets"])
                order.save(update_fields=["status"])
                transaction.on_commit(
                    lambda: _send_ticket_sms(order.user.phone_e164, ticket_numbers)
                )
            elif request.data.get("status") in {"failed", "cancelled"}:
                order.status = Order.Status.FAILED
                order.campaign.reserved_tickets = max(
                    0, order.campaign.reserved_tickets - len(order.ticket_numbers)
                )
                order.campaign.save(update_fields=["reserved_tickets"])
                order.save(update_fields=["status"])
        return Response({"status": "accepted"})


def _send_ticket_sms(phone_e164, ticket_numbers):
    try:
        send_ticket_confirmation(phone_e164=phone_e164, ticket_numbers=ticket_numbers)
    except SMSHubError as error:
        logger.error("Unable to deliver ticket confirmation to %s: %s", phone_e164, error)
