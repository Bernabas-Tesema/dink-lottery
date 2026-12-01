import re


def mask_ethiopian_phone(raw_phone):
    digits = re.sub(r"\D", "", raw_phone or "")
    local = digits[3:] if digits.startswith("251") else digits[1:] if digits.startswith("0") else digits
    if len(local) >= 6:
        return f"+251 {local[:2]}• ••• •{local[-3:]}"
    return "+251 91• ••• •000"
