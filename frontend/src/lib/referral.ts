const MY_REFERRAL_CODE_KEY = "dink_my_referral_code";
const REFERRED_BY_KEY = "dink_referred_by";

function sanitizeCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 24);
}

export function getUserReferralCode(phoneE164?: string, fullName?: string): string {
  const digits = (phoneE164 || "").replace(/\D/g, "");
  if (digits.length >= 4) {
    const code = `KOKO-${digits.slice(-4)}${digits.slice(-6, -4) || "ET"}`;
    try {
      localStorage.setItem(MY_REFERRAL_CODE_KEY, code);
    } catch {
      // ignore storage errors
    }
    return code;
  }

  try {
    const existing = localStorage.getItem(MY_REFERRAL_CODE_KEY);
    if (existing) return existing;
  } catch {
    // ignore storage errors
  }

  const namePart = sanitizeCode(fullName || "").slice(0, 4) || "USER";
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  const generated = `KOKO-${namePart}${randomPart}`;
  try {
    localStorage.setItem(MY_REFERRAL_CODE_KEY, generated);
  } catch {
    // ignore storage errors
  }
  return generated;
}

export function buildReferralUrl(code: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://kokolottery.et";
  return `${origin}/?ref=${encodeURIComponent(sanitizeCode(code))}`;
}

export function captureReferralFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) {
      const cleaned = sanitizeCode(ref);
      if (cleaned) {
        localStorage.setItem(REFERRED_BY_KEY, cleaned);
        return cleaned;
      }
    }
  } catch {
    // ignore URL/storage errors
  }
  return null;
}

export function getStoredReferredBy(): string {
  try {
    return localStorage.getItem(REFERRED_BY_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredReferredBy(code: string): void {
  const cleaned = sanitizeCode(code);
  try {
    if (cleaned) {
      localStorage.setItem(REFERRED_BY_KEY, cleaned);
    } else {
      localStorage.removeItem(REFERRED_BY_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
