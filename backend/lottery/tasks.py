from celery import shared_task


@shared_task(
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_kwargs={"max_retries": 3},
)
def send_sms(phone_e164: str, message: str) -> None:
    """Send an SMS through the configured provider without blocking an API request."""
    raise NotImplementedError("Configure an SMS provider before enabling SMS delivery.")
