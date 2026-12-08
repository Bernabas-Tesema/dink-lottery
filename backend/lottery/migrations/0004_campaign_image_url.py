from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("lottery", "0003_order_payment_method_checkout_url"),
    ]

    operations = [
        migrations.AddField(
            model_name="campaign",
            name="image_url",
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name="campaign",
            name="equipment_image",
            field=models.ImageField(blank=True, upload_to="campaigns/equipment/"),
        ),
    ]
