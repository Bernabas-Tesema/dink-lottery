from rest_framework import serializers

from .models import Category, Campaign, DrawResult, OrganizerStore, Order, Ticket
from .services.phone_masking import mask_ethiopian_phone


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "slug", "label_en", "label_am"]


class PublicOrganizerSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrganizerStore
        fields = [
            "id", "slug", "name_en", "name_am", "city_en", "city_am",
            "owner_photo", "cover_banner", "bio_en", "bio_am",
            "tiktok_url", "telegram_url", "instagram_url", "website_url",
            "license_number", "issuing_authority_en", "issuing_authority_am",
            "license_expiry_date", "status",
        ]


class PublicCampaignSerializer(serializers.ModelSerializer):
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    organizer_name_en = serializers.SerializerMethodField()
    organizer_name_am = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = [
            "id", "slug", "ownership", "store_id", "category_slug",
            "organizer_name_en", "organizer_name_am", "title_en", "title_am",
            "location_en", "location_am", "prize_description_en",
            "prize_description_am", "ticket_price_etb", "ends_at_utc",
            "draw_date_utc", "equipment_image", "image_url", "tiktok_url", "status",
            "allow_manual_number_pick", "total_tickets",
        ]

    def get_organizer_name_en(self, obj):
        return obj.store.name_en if obj.store else "Dink Lottery"

    def get_organizer_name_am(self, obj):
        return obj.store.name_am if obj.store else "ድንቅ ሎተሪ"


class InternalCampaignSerializer(serializers.ModelSerializer):
    class Meta:
        model = Campaign
        fields = "__all__"


class DrawResultSerializer(serializers.ModelSerializer):
    winner_phone = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = DrawResult
        fields = [
            "id", "campaign", "title_en", "title_am", "organizer_name_en",
            "organizer_name_am", "organizer_permit_number", "ownership",
            "prize_image", "winner_photo", "winner_name", "winner_phone",
            "winner_masked_phone", "winner_city_en", "winner_city_am",
            "winning_ticket_code", "handover_summary_en", "handover_summary_am",
            "tiktok_url", "draw_timestamp_utc", "status",
        ]
        read_only_fields = ["winner_masked_phone", "status"]

    def create(self, validated_data):
        raw_phone = validated_data.pop("winner_phone", "")
        validated_data["winner_masked_phone"] = mask_ethiopian_phone(raw_phone)
        validated_data["status"] = DrawResult.Status.COMPLETED
        return super().create(validated_data)


class CustomerOrderSerializer(serializers.ModelSerializer):
    campaign_title_en = serializers.CharField(source="campaign.title_en", read_only=True)
    campaign_title_am = serializers.CharField(source="campaign.title_am", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "order_reference", "chapa_reference", "campaign", "campaign_title_en",
            "campaign_title_am", "ticket_numbers", "total_etb", "status", "created_at",
        ]


class CustomerTicketSerializer(serializers.ModelSerializer):
    campaign_title_en = serializers.CharField(source="campaign.title_en", read_only=True)
    campaign_title_am = serializers.CharField(source="campaign.title_am", read_only=True)
    organizer_name_en = serializers.SerializerMethodField()
    organizer_name_am = serializers.SerializerMethodField()
    order_reference = serializers.CharField(source="order.order_reference", read_only=True)
    chapa_reference = serializers.CharField(source="order.chapa_reference", read_only=True)

    class Meta:
        model = Ticket
        fields = [
            "id", "ticket_code", "ticket_number", "campaign", "campaign_title_en",
            "campaign_title_am", "organizer_name_en", "organizer_name_am",
            "order_reference", "chapa_reference", "purchased_at",
        ]

    def get_organizer_name_en(self, obj):
        return obj.campaign.store.name_en if obj.campaign.store else "Dink Lottery"

    def get_organizer_name_am(self, obj):
        return obj.campaign.store.name_am if obj.campaign.store else "ድንቅ ሎተሪ"
