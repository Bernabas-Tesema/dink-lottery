import hashlib
import hmac

import requests
from django.conf import settings


class ChapaError(Exception):
    pass


def initialize_payment(*, amount, email, first_name, last_name, tx_ref, callback_url, return_url):
    if not settings.CHAPA_SECRET_KEY:
        raise ChapaError("CHAPA_SECRET_KEY is not configured.")
    response = requests.post(
        f"{settings.CHAPA_BASE_URL}/transaction/initialize",
        headers={"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"},
        json={
            "amount": str(amount),
            "currency": "ETB",
            "email": email,
            "first_name": first_name,
            "last_name": last_name,
            "tx_ref": tx_ref,
            "callback_url": callback_url,
            "return_url": return_url,
        },
        timeout=15,
    )
    try:
        response.raise_for_status()
        payload = response.json()
    except (requests.RequestException, ValueError) as error:
        raise ChapaError("Chapa payment initialization failed.") from error
    if payload.get("status") != "success" or not payload.get("data", {}).get("checkout_url"):
        raise ChapaError("Chapa did not return a checkout URL.")
    return payload["data"]


def verify_webhook_signature(payload, signature):
    if not settings.CHAPA_WEBHOOK_SECRET:
        return False
    digest = hmac.new(
        settings.CHAPA_WEBHOOK_SECRET.encode(),
        payload,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(digest, signature or "")
