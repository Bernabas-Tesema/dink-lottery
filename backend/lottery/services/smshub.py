import requests
from django.conf import settings


class SMSHubError(Exception):
    pass


def _msisdn(phone_e164):
    if phone_e164.startswith("+251"):
        return "0" + phone_e164[4:]
    return phone_e164


def send_sms(*, phone_e164, text):
    if not settings.SMSHUB_API_KEY:
        raise SMSHubError("SMSHUB_API_KEY is not configured.")
    try:
        response = requests.post(
            settings.SMSHUB_URL,
            headers={
                "Authorization": f"Bearer {settings.SMSHUB_API_KEY}",
                "Content-Type": "application/json",
            },
            json={"msisdn": _msisdn(phone_e164), "text": text},
            timeout=15,
        )
        response.raise_for_status()
    except requests.RequestException as error:
        raise SMSHubError("SMSHub delivery failed.") from error


def send_otp(*, phone_e164, code):
    send_sms(
        phone_e164=phone_e164,
        text=(
            f"Your KOKO lottery verification code is {code}. "
            "It expires in 5 minutes. Do not share this code.\n"
            f"የKOKO ሎተሪ ማረጋገጫ ኮድዎ {code} ነው። "
            "በ5 ደቂቃ ውስጥ ያልፋል። ኮዱን ለማንም አያጋሩ።"
        ),
    )


def send_ticket_confirmation(*, phone_e164, ticket_numbers):
    numbers = ", ".join(f"KOKO-{number:03d}" for number in ticket_numbers)
    send_sms(
        phone_e164=phone_e164,
        text=(
            f"KOKO lottery payment confirmed. Your lottery numbers are {numbers}.\n"
            f"የKOKO ሎተሪ ክፍያዎ ተረጋግጧል። የሎተሪ ቁጥሮችዎ፦ {numbers}።"
        ),
    )
