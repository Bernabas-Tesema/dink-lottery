from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import Group
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import IntegrityError
from django.utils import timezone

from lottery.models import Campaign, Category, DrawResult, PlatformSetting

# 1x1 transparent PNG so a draw result can be saved without an uploaded photo.
PRIZE_PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4"
    "890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082"
)

CATEGORIES = (
    ("vehicles", "Vehicles", "ተሽከርካሪዎች"),
    ("property", "Property", "ንብረት"),
    ("electronics", "Electronics", "ኤሌክትሮኒክስ"),
    ("equipment", "Equipment", "መሣሪያዎች"),
)

CAMPAIGNS = (
    {
        "slug": "bajaj-boxer",
        "category": "vehicles",
        "title_en": "Bajaj Boxer",
        "title_am": "ባጃጅ ቦክሰር",
        "prize_description_en": "A new Bajaj Boxer motorcycle.",
        "prize_description_am": "አዲስ ባጃጅ ቦክሰር ሞተር ብስክሌት።",
        "prize_value_etb": Decimal("185000"),
        "ticket_price_etb": Decimal("50"),
        "total_tickets": 4000,
        "location_en": "Addis Ababa",
        "location_am": "አዲስ አበባ",
        "status": Campaign.Status.ACTIVE,
        "days_until_draw": 21,
    },
    {
        "slug": "bole-apartment",
        "category": "property",
        "title_en": "Two-bedroom apartment in Bole",
        "title_am": "የሁለት መኝታ ቤት አፓርታማ በቦሌ",
        "prize_description_en": "A two-bedroom apartment in Bole, Addis Ababa.",
        "prize_description_am": "በቦሌ አዲስ አበባ የሁለት መኝታ ቤት አፓርታማ።",
        "prize_value_etb": Decimal("4500000"),
        "ticket_price_etb": Decimal("100"),
        "total_tickets": 50000,
        "location_en": "Bole, Addis Ababa",
        "location_am": "ቦሌ፣ አዲስ አበባ",
        "status": Campaign.Status.ACTIVE,
        "days_until_draw": 45,
    },
    {
        "slug": "samsung-tv",
        "category": "electronics",
        "title_en": "Samsung 55-inch TV",
        "title_am": "ሳምሰንግ 55 ኢንች ቲቪ",
        "prize_description_en": "A 55-inch Samsung smart television.",
        "prize_description_am": "የ55 ኢንች ሳምሰንግ ስማርት ቴሌቪዥን።",
        "prize_value_etb": Decimal("65000"),
        "ticket_price_etb": Decimal("20"),
        "total_tickets": 4000,
        "location_en": "Addis Ababa",
        "location_am": "አዲስ አበባ",
        "status": Campaign.Status.ACTIVE,
        "days_until_draw": 14,
    },
    {
        "slug": "toyota-corolla-draw",
        "category": "vehicles",
        "title_en": "Toyota Corolla",
        "title_am": "ቶዮታ ኮሮላ",
        "prize_description_en": "A Toyota Corolla. This draw is already complete.",
        "prize_description_am": "ቶዮታ ኮሮላ። ይህ ዕጣ ተጠናቋል።",
        "prize_value_etb": Decimal("3200000"),
        "ticket_price_etb": Decimal("100"),
        "total_tickets": 32000,
        "confirmed_tickets": 32000,
        "location_en": "Addis Ababa",
        "location_am": "አዲስ አበባ",
        "status": Campaign.Status.COMPLETED,
        "days_until_draw": -10,
    },
)


class Command(BaseCommand):
    help = "Load categories, platform draws, and one published result if they are missing."

    def handle(self, *args, **options):
        PlatformSetting.get_solo()
        self._create_once(Group.objects.get_or_create, name="Platform staff")
        for slug, label_en, label_am in CATEGORIES:
            Category.objects.update_or_create(
                slug=slug,
                defaults={"label_en": label_en, "label_am": label_am},
            )

        now = timezone.now()
        for item in CAMPAIGNS:
            category = Category.objects.get(slug=item["category"])
            draw_at = now + timedelta(days=item["days_until_draw"])
            self._create_once(
                Campaign.objects.get_or_create,
                slug=item["slug"],
                defaults={
                    "category": category,
                    "ownership": Campaign.Ownership.PLATFORM,
                    "title_en": item["title_en"],
                    "title_am": item["title_am"],
                    "location_en": item["location_en"],
                    "location_am": item["location_am"],
                    "prize_description_en": item["prize_description_en"],
                    "prize_description_am": item["prize_description_am"],
                    "prize_value_etb": item["prize_value_etb"],
                    "ticket_price_etb": item["ticket_price_etb"],
                    "total_tickets": item["total_tickets"],
                    "confirmed_tickets": item.get("confirmed_tickets", 0),
                    "status": item["status"],
                    "ends_at_utc": draw_at,
                    "draw_date_utc": draw_at,
                },
            )

        completed = Campaign.objects.get(slug="toyota-corolla-draw")
        result, created = self._create_once(
            DrawResult.objects.get_or_create,
            title_en="Toyota Corolla",
            defaults={
                "campaign": completed,
                "title_am": "ቶዮታ ኮሮላ",
                "organizer_name_en": "KOKO Lottery",
                "organizer_name_am": "ኮኮ ሎተሪ",
                "ownership": Campaign.Ownership.PLATFORM,
                "winner_name": "Abel Tadesse",
                "winner_masked_phone": "+251 91 *** **21",
                "winner_city_en": "Addis Ababa",
                "winner_city_am": "አዲስ አበባ",
                "winning_ticket_code": "KOKO-18442",
                "handover_summary_en": "The Corolla was handed over in Addis Ababa.",
                "handover_summary_am": "ኮሮላው በአዲስ አበባ ተረክቧል።",
                "status": DrawResult.Status.COMPLETED,
                "draw_timestamp_utc": now - timedelta(days=10),
                "prize_image": ContentFile(PRIZE_PNG, name="toyota-corolla.png"),
            },
        )
        if created and result is not None:
            result.prize_image.save("toyota-corolla.png", ContentFile(PRIZE_PNG), save=True)

        self.stdout.write(self.style.SUCCESS(
            f"Seeded {Category.objects.count()} categories and {Campaign.objects.count()} draws."
        ))

    @staticmethod
    def _create_once(creator, **kwargs):
        try:
            return creator(**kwargs)
        except IntegrityError:
            return None, False
