import hashlib
import hmac

import requests
from django.conf import settings


class ChapaError(Exception):
    pass


PAYMENT_METHODS = {
    "telebirr": ("Telebirr", "telebirr_logo.svg"),
    "cbebirr": ("CBE Birr", "cbebirr_logo.svg"),
    "awashbirr": ("Awash Birr", "awashbirr_logo.svg"),
    "awash_bank": ("Awash Bank", "awash_bank_logo.svg"),
    "coopay_ebirr": ("Coopay-Ebirr", "coop_card_logo.svg"),
    "mpesa": ("M-Pesa", "mpesa_logo.svg"),
    "paypal": ("PayPal", "paypal_icon.svg"),
    "boa_card": ("BOA Card", "boa_logo.svg"),
    "amole": ("Amole", "amole_logo.svg"),
    "enat_bank": ("Enat Bank", "enat_bank_logo.svg"),
    "amhara_bank": ("Amhara Bank", "amhara_bank_logo.svg"),
    "card": ("Credit / Debit Card", "card.png"),
    "cbe_bank": ("CBE Bank Transfer", "cbe_bank_logo.svg"),
    "coop": ("COOP", "coop_bank_logo.svg"),
}


def available_payment_methods():
    configured = [
        method.strip().lower()
        for method in settings.CHAPA_PAYMENT_METHODS.split(",")
        if method.strip()
    ]
    unknown = sorted(set(configured) - PAYMENT_METHODS.keys())
    if unknown:
        raise ChapaError(
            "CHAPA_PAYMENT_METHODS contains unsupported identifiers: "
            + ", ".join(unknown)
        )
    return [
        {
            "id": method,
            "name": PAYMENT_METHODS[method][0],
            "logo_url": (
                "https://developer.chapa.co/payment_methods/"
                + PAYMENT_METHODS[method][1]
            ),
        }
        for method in dict.fromkeys(configured)
    ]


def _chapa_message(payload, fallback):
    if not isinstance(payload, dict):
        return fallback
    message = payload.get("message")
    if isinstance(message, str) and message.strip():
        return message.strip()
    if isinstance(message, dict):
        parts = []
        for key, value in message.items():
            if isinstance(value, list):
                parts.append(f"{key}: {', '.join(str(item) for item in value)}")
            elif value:
                parts.append(f"{key}: {value}")
        if parts:
            return "; ".join(parts)
    return fallback


def initialize_payment(
    *, amount, email, first_name, last_name, tx_ref, callback_url, return_url,
    payment_method=None,
):
    if not settings.CHAPA_SECRET_KEY:
        raise ChapaError(
            "CHAPA_SECRET_KEY is not configured on the backend."
        )
    payload = {
        "amount": str(amount),
        "currency": "ETB",
        "email": email,
        "first_name": (first_name or "Customer")[:50],
        "last_name": (last_name or "Customer")[:50],
        "tx_ref": tx_ref,
        "callback_url": callback_url,
        "return_url": return_url,
    }
    if payment_method:
        payload["meta"] = {"selected_payment_method": payment_method}
    try:
        response = requests.post(
            f"{settings.CHAPA_BASE_URL}/transaction/initialize",
            headers={"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"},
            json=payload,
            timeout=15,
        )
    except requests.RequestException as error:
        raise ChapaError("Chapa payment initialization failed.") from error
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.status_code >= 400 or not isinstance(body, dict):
        raise ChapaError(_chapa_message(body, "Chapa payment initialization failed."))
    checkout_url = str((body.get("data") or {}).get("checkout_url") or "")
    if body.get("status") != "success" or not checkout_url:
        raise ChapaError(_chapa_message(body, "Chapa did not return a checkout URL."))
    return body["data"]


def verify_payment(tx_ref):
    if not settings.CHAPA_SECRET_KEY:
        raise ChapaError("CHAPA_SECRET_KEY is not configured.")
    try:
        response = requests.get(
            f"{settings.CHAPA_BASE_URL}/transaction/verify/{tx_ref}",
            headers={"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"},
            timeout=15,
        )
        response.raise_for_status()
        payload = response.json()
    except (requests.RequestException, ValueError) as error:
        raise ChapaError("Chapa payment verification failed.") from error
    data = payload.get("data")
    if payload.get("status") != "success" or not isinstance(data, dict):
        raise ChapaError("Chapa did not return a verified transaction.")
    return data


def verify_webhook_signature(payload, signature, static_signature=None):
    if not settings.CHAPA_WEBHOOK_SECRET:
        return False
    secret = settings.CHAPA_WEBHOOK_SECRET.encode()
    payload_digest = hmac.new(
        secret,
        payload,
        hashlib.sha256,
    ).hexdigest()
    static_digest = hmac.new(secret, secret, hashlib.sha256).hexdigest()
    return hmac.compare_digest(payload_digest, signature or "") or hmac.compare_digest(
        static_digest, static_signature or ""
    )
