from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("lottery", "0002_campaign_campaign_status_date_idx_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="payment_method",
            field=models.CharField(blank=True, max_length=40),
        ),
        migrations.AddField(
            model_name="order",
            name="checkout_url",
            field=models.URLField(blank=True, max_length=500),
        ),
    ]
