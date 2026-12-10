import type {
  Campaign,
  CategoryItem,
  CustomerOrder,
  CustomerTicket,
  DrawResultRecord,
  OrganizerStore,
  UserRole,
} from "../types/lottery";

function apiBase() {
  const raw = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1").replace(/\/$/, "");
  return raw.endsWith("/api/v1") ? raw : `${raw}/api/v1`;
}

const API_BASE = apiBase();
const ACCESS_TOKEN_KEY = "dink_access_token";
const REFRESH_TOKEN_KEY = "dink_refresh_token";

type ApiCampaign = {
  id: number;
  slug: string;
  ownership: "platform" | "store";
  store_id: number | null;
  category_slug: string;
  organizer_name_en: string;
  organizer_name_am: string;
  title_en: string;
  title_am: string;
  location_en: string;
  location_am: string;
  prize_description_en: string;
  prize_description_am: string;
  ticket_price_etb: string | number;
  total_tickets?: number;
  ends_at_utc: string;
  draw_date_utc: string;
  equipment_image: string | null;
  tiktok_url: string;
  image_url?: string;
  status: Campaign["status"];
  allow_manual_number_pick: boolean;
};

type ApiCategory = { id: number; slug: string; label_en: string; label_am: string };
type ApiResult = {
  id: number;
  campaign: number | null;
  title_en: string;
  title_am: string;
  organizer_name_en: string;
  organizer_name_am: string;
  organizer_permit_number: string;
  ownership: "platform" | "store";
  prize_image: string;
  winner_photo: string | null;
  winner_name: string;
  winner_masked_phone: string;
  winner_city_en: string;
  winner_city_am: string;
  winning_ticket_code: string;
  handover_summary_en: string;
  handover_summary_am: string;
  tiktok_url: string;
  draw_timestamp_utc: string;
  status: "completed" | "awaiting_draw";
};

export type AuthResponse = {
  access: string;
  refresh: string;
  user: { id: number; phone_e164: string; full_name?: string; role: UserRole };
};

type ApiOrder = {
  id: number;
  order_reference: string;
  chapa_reference: string;
  campaign: number;
  campaign_title_en: string;
  campaign_title_am: string;
  ticket_numbers: number[];
  total_etb: string | number;
  status: "pending" | "paid" | "failed";
  created_at: string;
};

type ApiTicket = {
  id: number;
  ticket_code: string;
  ticket_number: number;
  campaign: number;
  campaign_title_en: string;
  campaign_title_am: string;
  organizer_name_en: string;
  organizer_name_am: string;
  order_reference: string;
  chapa_reference: string;
  purchased_at: string;
};

export type PaymentMethod = {
  id: string;
  name: string;
  logo_url: string;
};

export type PaymentOrder = {
  order_reference: string;
  ticket_numbers: number[];
  total_etb: string | number;
  currency: "ETB";
};

function token() {
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  authenticated = true
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const access = authenticated ? token() : null;
  if (access) headers.set("Authorization", `Bearer ${access}`);
  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const body = await response.text();
  let payload: unknown = null;
  if (body) {
    try {
      payload = JSON.parse(body);
    } catch {
      payload = body;
    }
  }
  if (!response.ok) {
    const detail =
      typeof payload === "object" && payload && "detail" in payload
        ? String((payload as { detail: unknown }).detail)
        : `Request failed (${response.status}).`;
    throw new Error(detail);
  }
  return payload as T;
}

function publicRequest<T>(path: string, init: RequestInit = {}) {
  return request<T>(path, init, false);
}

export function saveAuth(response: AuthResponse) {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, response.access);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, response.refresh);
}

export function clearAuth() {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function hasAuthToken() {
  return Boolean(token());
}

export const api = {
  requestOtp: (phone: string) =>
    publicRequest<{ detail: string }>("/auth/request-otp/", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  verifyOtp: (phone: string, code: string, fullName?: string, password?: string) =>
    publicRequest<AuthResponse>("/auth/verify-otp/", {
      method: "POST",
      body: JSON.stringify({ phone, code, full_name: fullName, password }),
    }),
  login: (phone: string, password: string) =>
    publicRequest<AuthResponse>("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    }),
  campaigns: () => publicRequest<ApiCampaign[]>("/campaigns/"),
  categories: () => publicRequest<ApiCategory[]>("/categories/"),
  results: () => publicRequest<ApiResult[]>("/results/"),
  orders: () => request<ApiOrder[]>("/me/orders/"),
  tickets: () => request<ApiTicket[]>("/me/tickets/"),
  organizer: (id: string) => publicRequest<Record<string, unknown>>(`/organizers/${id}/`),
  paymentMethods: () =>
    publicRequest<{ methods: PaymentMethod[] }>("/payments/methods/"),
  createPlatformCampaign: (payload: {
    title_en: string;
    title_am: string;
    category_slug: string;
    category_label_en: string;
    category_label_am: string;
    prize_value_etb: number;
    ticket_price_etb: number;
    total_tickets: number;
    image_url?: string;
    ends_at_utc?: string;
    tiktok_url?: string;
  }) =>
    request<ApiCampaign>("/admin/campaigns/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createPaymentOrder: (campaignId: string, ticketNumbers: number[], quantity: number) =>
    request<PaymentOrder>("/payments/orders/", {
      method: "POST",
      body: JSON.stringify({
        campaign_id: campaignId,
        ticket_numbers: ticketNumbers,
        quantity,
      }),
    }),
  initializeOrderPayment: (orderReference: string, paymentMethod: string) =>
    request<{ order_reference: string; checkout_url: string }>("/payments/initialize/", {
      method: "POST",
      body: JSON.stringify({
        order_reference: orderReference,
        payment_method: paymentMethod,
      }),
    }),
  verifyPayment: (orderReference: string) =>
    request<{
      order_reference: string;
      status: "pending" | "paid" | "failed";
      total_etb: string | number;
      currency: "ETB";
      campaign_title_en: string;
      campaign_title_am: string;
      ticket_numbers: number[];
      user: { phone_e164: string; full_name: string; role: UserRole };
    }>("/payments/verify/", {
      method: "POST",
      body: JSON.stringify({ order_reference: orderReference }),
    }),
  visibility: () => request<{ organizers_feature_enabled: boolean }>("/admin/organizers-visibility/"),
  setVisibility: (enabled: boolean) =>
    request<{ organizers_feature_enabled: boolean }>("/admin/organizers-visibility/", {
      method: "PATCH",
      body: JSON.stringify({ organizers_feature_enabled: enabled }),
    }),
};

export function mapOrder(item: ApiOrder): CustomerOrder {
  return {
    id: String(item.id),
    orderReference: item.order_reference,
    chapaReference: item.chapa_reference,
    campaignId: String(item.campaign),
    campaignTitle: { en: item.campaign_title_en, am: item.campaign_title_am },
    ticketCount: item.ticket_numbers.length,
    ticketNumbers: item.ticket_numbers,
    totalEtb: Number(item.total_etb),
    status: item.status,
    createdAtUtc: item.created_at,
  };
}

export function mapTicket(item: ApiTicket): CustomerTicket {
  return {
    id: String(item.id),
    ticketCode: item.ticket_code,
    ticketNumber: item.ticket_number,
    campaignId: String(item.campaign),
    campaignTitle: { en: item.campaign_title_en, am: item.campaign_title_am },
    organizerName: { en: item.organizer_name_en, am: item.organizer_name_am },
    orderReference: item.order_reference,
    chapaReference: item.chapa_reference,
    amountEtb: 0,
    purchasedAtUtc: item.purchased_at,
    status: "paid",
    qrPayload: `DINKLOTTERY:V1:${item.campaign}:${item.ticket_code}:${item.chapa_reference}`,
  };
}

function campaignImage(item: ApiCampaign): { imageBase: string; customImageUrl?: string } {
  const uploaded = item.image_url || "";
  if (uploaded.startsWith("data:") || uploaded.startsWith("http")) {
    return { imageBase: "/images/byd-ev", customImageUrl: uploaded };
  }
  if (uploaded.startsWith("/images/")) {
    return { imageBase: uploaded.replace(/-480\.webp$|\.webp$/, "") };
  }
  if (item.equipment_image) {
    return { imageBase: item.equipment_image };
  }
  return { imageBase: "/images/byd-ev" };
}

export function mapCampaign(item: ApiCampaign): Campaign {
  const image = campaignImage(item);
  return {
    id: String(item.id),
    slug: item.slug,
    storeId: item.store_id === null ? null : String(item.store_id),
    ownership: item.ownership,
    organizerName: { en: item.organizer_name_en, am: item.organizer_name_am },
    organizerLicenseNumber: "",
    organizerLicenseStatus: "approved",
    title: { en: item.title_en, am: item.title_am },
    category: item.category_slug,
    location: { en: item.location_en, am: item.location_am },
    prizeDescription: { en: item.prize_description_en, am: item.prize_description_am },
    prizeValueEtb: 0,
    ticketPriceEtb: Number(item.ticket_price_etb),
    totalTickets: item.total_tickets || 0,
    confirmedTickets: 0,
    reservedTickets: 0,
    startsAtUtc: item.ends_at_utc,
    endsAtUtc: item.ends_at_utc,
    drawDateUtc: item.draw_date_utc,
    imageBase: image.imageBase,
    customImageUrl: image.customImageUrl,
    tiktokUrl: item.tiktok_url || undefined,
    galleryCaptions: [],
    status: item.status,
    allowManualNumberPick: item.allow_manual_number_pick,
    eligibilityRules: { en: "", am: "" },
    drawRules: { en: "", am: "" },
    takenNumbers: [],
  };
}

export function mapCategory(item: ApiCategory): CategoryItem {
  return { id: item.slug, label: { en: item.label_en, am: item.label_am } };
}

export function mapResult(item: ApiResult): DrawResultRecord {
  return {
    id: String(item.id),
    campaignId: item.campaign === null ? "" : String(item.campaign),
    campaignTitle: { en: item.title_en, am: item.title_am },
    organizerName: { en: item.organizer_name_en, am: item.organizer_name_am },
    organizerPermitNumber: item.organizer_permit_number,
    ownership: item.ownership,
    prizeValueEtb: 0,
    prizeImage: item.prize_image,
    winnerPhoto: item.winner_photo || undefined,
    winnerName: item.winner_name,
    winnerCity: { en: item.winner_city_en, am: item.winner_city_am },
    handoverSummary: { en: item.handover_summary_en, am: item.handover_summary_am },
    tiktokUrl: item.tiktok_url || undefined,
    eligibleTicketCount: 0,
    winningTicketCode: item.winning_ticket_code,
    winnerMaskedPhone: item.winner_masked_phone,
    drawTimestampUtc: item.draw_timestamp_utc,
    auditCommitmentHash: "",
    primaryOperator: "",
    secondaryApprover: "",
    status: item.status,
  };
}

export function emptyCustomerData(): { orders: CustomerOrder[]; tickets: CustomerTicket[] } {
  return { orders: [], tickets: [] };
}
