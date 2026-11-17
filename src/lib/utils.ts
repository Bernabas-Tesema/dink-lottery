import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Consistently format Ethiopian Birr currency across English and Amharic locales.
 * Always renders as "ETB 200" or "ETB 1,500".
 */
export function formatETB(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `ETB ${formatted}`;
}

/**
 * Normalize an Ethiopian phone input (e.g. 0911223344, 911223344, +251911223344, 711223344)
 * into the canonical 9-digit local part (9XXXXXXXX or 7XXXXXXXX) or full +251 format.
 */
export function extractEthiopianLocalDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("251") && digits.length >= 12) {
    return digits.slice(3, 12);
  }
  if (digits.startsWith("0") && digits.length >= 10) {
    return digits.slice(1, 10);
  }
  return digits.slice(0, 9);
}

export function isValidEthiopianPhone(localDigits: string): boolean {
  return /^[79]\d{8}$/.test(localDigits);
}

export function formatPhoneE164(localDigits: string): string {
  const clean = extractEthiopianLocalDigits(localDigits);
  return `+251${clean}`;
}

export function formatPhoneDisplay(e164: string): string {
  const clean = extractEthiopianLocalDigits(e164);
  if (clean.length !== 9) return e164;
  return `+251 ${clean.slice(0, 2)} ${clean.slice(2, 5)} ${clean.slice(5, 9)}`;
}

export function formatDateTime(isoUtc: string, lang: "en" | "am"): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat(lang === "am" ? "am-ET" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateOnly(isoUtc: string, lang: "en" | "am"): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat(lang === "am" ? "am-ET" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function daysUntil(isoUtc: string, nowMs: number = Date.now()): number {
  const target = new Date(isoUtc).getTime();
  return Math.ceil((target - nowMs) / (1000 * 60 * 60 * 24));
}

/**
 * Format a lottery ticket number with DN- prefix and minimum 3 digits (e.g. DN-001, DN-042, DN-1000).
 */
export function formatTicketNumber(num: number): string {
  const safeNum = Math.max(1, Math.floor(num));
  return `DN-${String(safeNum).padStart(3, "0")}`;
}

/**
 * Format a ticket number for Dink Lottery confirmation SMS using the DL- prefix (e.g. DL-001, DL-042).
 */
export function formatSmsTicketCode(num: number): string {
  const safeNum = Math.max(1, Math.floor(num));
  return `DL-${String(safeNum).padStart(3, "0")}`;
}

/**
 * Build the confirmation SMS payload sent to the customer's phone when payment is confirmed.
 */
export function buildPaymentSmsConfirmation(ticketNumbers: number[]): {
  sender: string;
  codes: string[];
  message: string;
} {
  const codes = ticketNumbers.map((num) => formatSmsTicketCode(num));
  return {
    sender: "Dink Lottery",
    codes,
    message: `Dink Lottery ye eta kuter ${codes.join(", ")}`,
  };
}


