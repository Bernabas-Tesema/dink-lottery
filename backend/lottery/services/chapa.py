import hashlib
import hmac
import logging
from decimal import Decimal, InvalidOperation
from urllib.parse import quote

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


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


def etb_to_cents(amount):
    try:
        cents = (Decimal(str(amount)) * 100).quantize(Decimal("1"))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise ChapaError("Payment amount is invalid.") from error
    if not cents.is_finite() or cents != cents.to_integral_value() or int(cents) < 100:
        raise ChapaError("Chapa requires a minimum payment of 1.00 ETB.")
    return int(cents)


def _uses_v2():
    return settings.CHAPA_BASE_URL.rstrip("/").endswith("/v2")


def _auth_headers():
    return {"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"}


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
    error = payload.get("error")
    if isinstance(error, dict):
        detail = error.get("message") or error.get("code")
        if detail:
            return str(detail)
    return fallback


def _read_response(response, fallback):
    try:
        body = response.json()
    except ValueError:
        body = {}
    if response.status_code >= 400 or not isinstance(body, dict):
        logger.error(
            "Chapa request failed with %s: %s",
            response.status_code,
            (response.text or "")[:500],
        )
        raise ChapaError(
            _chapa_message(body, f"{fallback} ({response.status_code}).")
        )
    return body


def initialize_payment(
    *, amount, email, first_name, last_name, tx_ref, callback_url, return_url,
    payment_method=None, phone_number="",
):
    if not settings.CHAPA_SECRET_KEY:
        raise ChapaError("CHAPA_SECRET_KEY is not configured on the backend.")
    if len(tx_ref) > 20:
        raise ChapaError("Payment reference must be 20 characters or fewer.")
    if _uses_v2():
        payload = {
            "amount": etb_to_cents(amount),
            "currency": "ETB",
            "merchant_reference": tx_ref,
            "customer": {
                "first_name": (first_name or "Customer")[:50],
                "last_name": (last_name or "Customer")[:50],
                "email": email,
            },
            "meta": {"order_reference": tx_ref},
            "customization": {
                "title": "KOKO Lottery",
                "description": f"Ticket payment {tx_ref}",
            },
        }
        if phone_number:
            payload["customer"]["phone_number"] = phone_number
        if payment_method:
            payload["preferred_payment_methods"] = [payment_method]
            payload["meta"]["selected_payment_method"] = payment_method
        url = f"{settings.CHAPA_BASE_URL}/payments/hosted"
        headers = {**_auth_headers(), "Idempotency-Key": tx_ref}
    else:
        payload = {
            "amount": str(amount),
            "currency": "ETB",
            "email": email,
            "first_name": (first_name or "Customer")[:50],
            "last_name": (last_name or "Customer")[:50],
            "tx_ref": tx_ref,
            "customization": {
                "title": "KOKO Lottery",
                "description": f"Ticket payment {tx_ref}",
            },
        }
        if phone_number:
            payload["phone_number"] = phone_number
        if payment_method:
            payload["meta"] = {"selected_payment_method": payment_method}
        url = f"{settings.CHAPA_BASE_URL}/transaction/initialize"
        headers = _auth_headers()
    if str(callback_url).startswith("https://"):
        payload["callback_url"] = callback_url
    if str(return_url).startswith("https://"):
        payload["return_url"] = return_url
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=20)
    except requests.RequestException as error:
        raise ChapaError("Chapa could not be reached.") from error
    body = _read_response(response, "Chapa payment initialization failed")
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    checkout_url = str(data.get("checkout_url") or "")
    if body.get("status") != "success" or not checkout_url:
        raise ChapaError(_chapa_message(body, "Chapa did not return a checkout URL."))
    chapa_reference = checkout_url.rstrip("/").rsplit("/", 1)[-1]
    data["checkout_url"] = checkout_url
    data["chapa_reference"] = chapa_reference
    data["tx_ref"] = tx_ref
    return data


def verify_payment(tx_ref):
    if not settings.CHAPA_SECRET_KEY:
        raise ChapaError("CHAPA_SECRET_KEY is not configured.")
    if _uses_v2():
        url = f"{settings.CHAPA_BASE_URL}/payments/{quote(tx_ref, safe='')}/verify"
    else:
        url = f"{settings.CHAPA_BASE_URL}/transaction/verify/{quote(tx_ref, safe='')}"
    try:
        response = requests.get(url, headers=_auth_headers(), timeout=20)
    except requests.RequestException as error:
        raise ChapaError("Chapa payment verification failed.") from error
    payload = _read_response(response, "Chapa payment verification failed")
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
