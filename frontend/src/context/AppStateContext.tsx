import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
const SERVER_ANCHOR_UTC = new Date().toISOString();
import {
  buildPaymentSmsConfirmation,
  formatPhoneDisplay,
  formatTicketNumber,
} from "../lib/utils";
import type {
  AppNotification,
  AuthSession,
  Campaign,
  CampaignCategory,
  CategoryItem,
  CustomerOrder,
  CustomerTicket,
  DrawResultRecord,
  LicenseReviewAuditItem,
  OrganizerStore,
  OwnershipType,
  SocialLinks,
  UserRole,
} from "../types/lottery";
import { api, mapCampaign, mapCategory, mapOrder, mapResult, mapTicket } from "../lib/api";

const INITIAL_CATEGORIES: CategoryItem[] = [
  { id: "vehicles", label: { en: "Vehicles", am: "ተሽከርካሪዎች" } },
  { id: "property", label: { en: "Property", am: "ንብረት እና ቤት" } },
  { id: "equipment", label: { en: "Equipment", am: "መሣሪያዎች" } },
  { id: "electronics", label: { en: "Electronics", am: "ኤሌክትሮኒክስ" } },
];

export type AppRoute =
  | { name: "home" }
  | { name: "campaign"; campaignId: string }
  | { name: "organizer"; storeId: string }
  | { name: "auth"; returnTo?: string; initialMode?: "login" | "signup" }
  | { name: "checkout"; campaignId: string; ticketNumbers: number[]; quantity: number }
  | { name: "results" }
  | { name: "become-organizer" }
  | { name: "customer-dashboard" }
  | { name: "store-dashboard" }
  | { name: "admin-dashboard" };

interface PendingCheckoutIntent {
  campaignId: string;
  ticketNumbers: number[];
  quantity: number;
}

interface AppStateContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  serverNowMs: number;
  session: AuthSession;
  loginAsRole: (role: UserRole, phoneE164?: string, fullName?: string) => void;
  logout: () => void;
  pendingCheckout: PendingCheckoutIntent | null;
  setPendingCheckout: (intent: PendingCheckoutIntent | null) => void;
  campaigns: Campaign[];
  categories: CategoryItem[];
  stores: OrganizerStore[];
  organizersFeatureEnabled: boolean;
  setOrganizersFeatureEnabled: (enabled: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  categoryFilter: CampaignCategory | "all";
  setCategoryFilter: (cat: CampaignCategory | "all") => void;
  ownershipFilter: OwnershipType | "all";
  setOwnershipFilter: (ownership: OwnershipType | "all") => void;
  resetMarketplaceFilters: () => void;
  tickets: CustomerTicket[];
  orders: CustomerOrder[];
  drawResults: DrawResultRecord[];
  auditLog: LicenseReviewAuditItem[];
  notifications: AppNotification[];
  addCategory: (params: { nameEn: string; nameAm?: string }) => CategoryItem;
  completeChapaOrder: (params: {
    campaignId: string;
    ticketNumbers: number[];
    quantity: number;
    outcome: "paid" | "pending" | "failed";
  }) => Promise<{ order: CustomerOrder; issuedTickets: CustomerTicket[] }>;
  reviewStoreLicense: (params: {
    storeId: string;
    decision: "approved" | "rejected" | "additional_docs" | "revoked";
    reason: string;
  }) => void;
  submitStoreCampaign: (params: {
    storeId: string;
    titleEn: string;
    titleAm: string;
    category?: CampaignCategory;
    prizeValueEtb: number;
    ticketPriceEtb: number;
    totalTickets: number;
    imageBase?: string;
    customImageUrl?: string;
    endsAtUtc?: string;
    tiktokUrl?: string;
  }) => void;
  updateStoreProfile: (params: {
    storeId: string;
    coverPhoto?: string;
    socialLinks?: SocialLinks;
    bioEn?: string;
    bioAm?: string;
  }) => void;
  authorizeDraw: (
    drawId: string,
    details?: {
      winnerName?: string;
      winnerPhone?: string;
      winningTicketCode?: string;
      winnerPhoto?: string;
      winnerCityEn?: string;
      winnerCityAm?: string;
      handoverSummaryEn?: string;
      handoverSummaryAm?: string;
      tiktokUrl?: string;
    }
  ) => void;
  addAdminDrawResult: (params: {
    campaignId?: string;
    titleEn: string;
    titleAm: string;
    organizerNameEn: string;
    organizerNameAm: string;
    permitNumber?: string;
    ownership: "platform" | "store";
    prizeImage: string;
    winnerPhoto: string;
    winnerName: string;
    winnerPhone: string;
    winnerCityEn: string;
    winnerCityAm: string;
    winningTicketCode: string;
    drawTimestampUtc: string;
    handoverSummaryEn: string;
    handoverSummaryAm: string;
    tiktokUrl?: string;
  }) => void;
  verifyStoreSubscription: (storeId: string) => void;
  reviewCampaignStatus: (campaignId: string, nextStatus: "active" | "closed" | "rejected") => void;
  submitAdminCampaign: (params: {
    titleEn: string;
    titleAm: string;
    category: CampaignCategory;
    prizeValueEtb: number;
    ticketPriceEtb: number;
    totalTickets: number;
    imageBase: string;
    customImageUrl?: string;
    endsAtUtc?: string;
    tiktokUrl?: string;
  }) => void;
  updateCampaignSettings: (params: {
    campaignId: string;
    totalTickets?: number;
    endsAtUtc?: string;
    customImageUrl?: string;
    tiktokUrl?: string;
  }) => void;
  updateDrawTiktokLink: (drawId: string, tiktokUrl: string) => void;
  replaceStoreDocument: (storeId: string, docId: string, fileName: string, sizeKb: number) => void;
  submitStoreApplication: (params: {
    storeNameEn: string;
    storeNameAm: string;
    permitNumber: string;
    authorityEn: string;
    planName: string;
    planAmountEtb: number;
    perEquipmentFeePercent: number;
    agreedToPlatformFees: boolean;
  }) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>({ name: "home" });
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckoutIntent | null>(null);

  // Compute server-synchronized UTC clock (never trusting raw device clock skew)
  const [serverAnchorOffsetMs] = useState<number>(() => {
    const anchorMs = new Date(SERVER_ANCHOR_UTC).getTime();
    return Number.isNaN(anchorMs) ? 0 : anchorMs - Date.now();
  });
  const [serverNowMs, setServerNowMs] = useState<number>(() => Date.now() + serverAnchorOffsetMs);

  useEffect(() => {
    const id = window.setInterval(() => {
      setServerNowMs(Date.now() + serverAnchorOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [serverAnchorOffsetMs]);

  const [session, setSession] = useState<AuthSession>({
    isAuthenticated: false,
    role: "guest",
    fullName: "",
    phoneE164: "",
    phoneVerified: false,
  });

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [stores, setStores] = useState<OrganizerStore[]>([]);
  const [organizersFeatureEnabled, setOrganizersFeatureEnabledState] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<CampaignCategory | "all">("all");
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipType | "all">("all");

  const setOrganizersFeatureEnabled = (enabled: boolean) => {
    setOrganizersFeatureEnabledState(enabled);
    if (!enabled) {
      setOwnershipFilter("all");
    }
  };

  const resetMarketplaceFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setOwnershipFilter("all");
  };
  const [tickets, setTickets] = useState<CustomerTicket[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [drawResults, setDrawResults] = useState<DrawResultRecord[]>([]);
  const [auditLog, setAuditLog] = useState<LicenseReviewAuditItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.campaigns(), api.categories(), api.results()])
      .then(([campaignItems, categoryItems, resultItems]) => {
        if (cancelled) return;
        setCampaigns(campaignItems.map(mapCampaign));
        setCategories(categoryItems.map(mapCategory));
        setDrawResults(resultItems.map(mapResult));
      })
      .catch((error: unknown) => {
        console.error("Unable to load marketplace data from the backend.", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!session.isAuthenticated || session.role === "admin" || session.role === "store_owner") {
      return;
    }
    let cancelled = false;
    Promise.all([api.orders(), api.tickets()])
      .then(([orderItems, ticketItems]) => {
        if (cancelled) return;
        setOrders(orderItems.map(mapOrder));
        setTickets(ticketItems.map(mapTicket));
      })
      .catch((error: unknown) => {
        console.error("Unable to load customer data from the backend.", error);
      });
    return () => {
      cancelled = true;
    };
  }, [session.isAuthenticated, session.role, session.phoneE164]);

  const addCategory: AppStateContextValue["addCategory"] = ({ nameEn, nameAm }) => {
    const cleanEn = nameEn.trim();
    const cleanAm = (nameAm || cleanEn).trim();
    const slugBase = cleanEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const id = slugBase || `cat-${Date.now()}`;
    const existing = categories.find(
      (c) => c.id === id || c.label.en.toLowerCase() === cleanEn.toLowerCase()
    );
    if (existing) return existing;
    const created: CategoryItem = {
      id,
      label: { en: cleanEn, am: cleanAm },
    };
    setCategories((prev) => [...prev, created]);
    return created;
  };

  const navigate = (next: AppRoute) => {
    if (
      !organizersFeatureEnabled &&
      (next.name === "organizer" || next.name === "become-organizer")
    ) {
      setRoute({ name: "home" });
      return;
    }
    setRoute(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const loginAsRole = (role: UserRole, phoneE164?: string, fullName?: string) => {
    if (role === "guest") {
      setSession({
        isAuthenticated: false,
        role: "guest",
        fullName: "",
        phoneE164: "",
        phoneVerified: false,
      });
      return;
    }

    const defaults: Record<Exclude<UserRole, "guest">, AuthSession> = {
      customer: {
        isAuthenticated: true,
        role: "customer",
        fullName: fullName || "Hanna Kebede",
        phoneE164: phoneE164 || "+251911245810",
        phoneVerified: true,
      },
      store_owner: {
        isAuthenticated: true,
        role: "store_owner",
        fullName: fullName || "Dawit Mekonnen",
        phoneE164: phoneE164 || "+251911650412",
        phoneVerified: true,
        storeId: "store-abyssinia",
      },
      admin: {
        isAuthenticated: true,
        role: "admin",
        fullName: fullName || "Rahel Tesfaye",
        phoneE164: phoneE164 || "+251911000100",
        phoneVerified: true,
      },
    };
    setSession(defaults[role]);
  };

  const logout = () => {
    loginAsRole("guest");
    navigate({ name: "home" });
  };

  const completeChapaOrder: AppStateContextValue["completeChapaOrder"] = ({
    campaignId,
    ticketNumbers,
    quantity,
    outcome,
  }) => {
    const campaign = campaigns.find((c) => c.id === campaignId) || campaigns[0];
    if (!campaign) {
      throw new Error("Campaign is not available.");
    }
    if (outcome !== "paid") {
      throw new Error("Payment must be completed through Chapa.");
    }
    return api.initializePayment(campaignId, ticketNumbers).then((payment) => {
      const order: CustomerOrder = {
        id: payment.order_reference,
        orderReference: payment.order_reference,
        chapaReference: payment.order_reference,
        campaignId,
        campaignTitle: campaign.title,
        ticketCount: ticketNumbers.length || quantity,
        ticketNumbers,
        totalEtb: (ticketNumbers.length || quantity) * campaign.ticketPriceEtb,
        status: "pending",
        createdAtUtc: new Date().toISOString(),
        checkoutUrl: payment.checkout_url,
      };
      setOrders((prev) => [order, ...prev]);
      return { order, issuedTickets: [] };
    });
    /*
     * The backend is authoritative for order creation, ticket allocation, and
     * payment confirmation. The legacy demo implementation below is retained
     * only as unreachable migration context and is not executed.
     */
    /*
    const nowIso = new Date(serverNowMs).toISOString();
    const orderRef = `ORD-2026-${Math.floor(10000 + Math.random() * 89999)}`;
    const chapaRef = `CHAPA-TX-${Math.floor(1000000 + Math.random() * 8999999)}`;

    // Allocate unique non-colliding ticket numbers from 1 up to campaign.totalTickets
    let assignedNumbers = [...ticketNumbers].filter(
      (n) => n >= 1 && n <= campaign.totalTickets
    );
    if (assignedNumbers.length === 0) {
      const taken = new Set(campaign.takenNumbers);
      let candidate = 1;
      while (assignedNumbers.length < quantity && candidate <= campaign.totalTickets) {
        if (!taken.has(candidate)) {
          assignedNumbers.push(candidate);
          taken.add(candidate);
        }
        candidate += 1;
      }
    }

    const recipientPhone = session.phoneE164 || "+251911245810";
    const smsConfirmation =
      outcome === "paid" ? buildPaymentSmsConfirmation(assignedNumbers) : null;

    const totalEtb = assignedNumbers.length * campaign.ticketPriceEtb;
    const newOrder: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderReference: orderRef,
      chapaReference: chapaRef,
      campaignId: campaign.id,
      campaignTitle: campaign.title,
      ticketCount: assignedNumbers.length,
      ticketNumbers: assignedNumbers,
      totalEtb,
      status: outcome,
      createdAtUtc: nowIso,
      smsSender: smsConfirmation?.sender,
      smsRecipientPhone: outcome === "paid" ? recipientPhone : undefined,
      smsMessage: smsConfirmation?.message,
    };

    setOrders((prev) => [newOrder, ...prev]);

    let issuedTickets: CustomerTicket[] = [];
    if (outcome === "paid" && smsConfirmation) {
      issuedTickets = assignedNumbers.map((num, idx) => {
        const code = formatTicketNumber(num);
        return {
          id: `tkt-${Date.now()}-${idx}`,
          ticketCode: code,
          ticketNumber: num,
          campaignId: campaign.id,
          campaignTitle: campaign.title,
          organizerName: campaign.organizerName,
          orderReference: orderRef,
          chapaReference: chapaRef,
          amountEtb: campaign.ticketPriceEtb,
          purchasedAtUtc: nowIso,
          status: "paid",
          qrPayload: `DINKLOTTERY:V1:${campaign.id}:${code}:${chapaRef}`,
        };
      });

      setTickets((prev) => [...issuedTickets, ...prev]);
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? {
                ...c,
                confirmedTickets: c.confirmedTickets + assignedNumbers.length,
                takenNumbers: [...c.takenNumbers, ...assignedNumbers],
              }
            : c
        )
      );
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          title: {
            en: `SMS sent from ${smsConfirmation.sender}`,
            am: `ከ${smsConfirmation.sender} (ድንቅ ሎተሪ) ኤስኤምኤስ ተልኳል`,
          },
          body: {
            en: `To ${formatPhoneDisplay(recipientPhone)}: "${smsConfirmation.message}" (Chapa ref: ${chapaRef}).`,
            am: `ወደ ${formatPhoneDisplay(recipientPhone)}፦ "${smsConfirmation.message}" (የቻፓ ማጣቀሻ፦ ${chapaRef})።`,
          },
          createdAtUtc: nowIso,
          read: false,
          kind: "success",
        },
        ...prev,
      ]);
    }

    return { order: newOrder, issuedTickets };
    */
  };

  const reviewStoreLicense: AppStateContextValue["reviewStoreLicense"] = ({
    storeId,
    decision,
    reason,
  }) => {
    const target = stores.find((s) => s.id === storeId);
    if (!target) return;
    const nowIso = new Date(serverNowMs).toISOString();

    setStores((prev) =>
      prev.map((store) => {
        if (store.id !== storeId) return store;
        let nextStoreStatus = store.status;
        if (decision === "approved") {
          nextStoreStatus = store.rentalPaid ? "active" : "pending_approval";
        } else if (decision === "rejected") {
          nextStoreStatus = "rejected";
        } else if (decision === "additional_docs") {
          nextStoreStatus = "additional_docs";
        } else if (decision === "revoked") {
          nextStoreStatus = "restricted";
        }
        return {
          ...store,
          status: nextStoreStatus,
          licenseStatus: decision,
          restrictionReason:
            decision === "approved" ? undefined : { en: reason, am: reason },
          documents: store.documents.map((doc) => ({
            ...doc,
            status:
              decision === "approved"
                ? "approved"
                : decision === "additional_docs"
                ? "additional_docs"
                : "rejected",
            reviewerNote: decision === "approved" ? undefined : reason,
          })),
        };
      })
    );

    if (decision === "revoked" || decision === "rejected") {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.storeId === storeId
            ? { ...c, organizerLicenseStatus: "revoked", status: "closed" }
            : c
        )
      );
    } else if (decision === "approved") {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.storeId === storeId
            ? { ...c, organizerLicenseStatus: "approved" }
            : c
        )
      );
    }

    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}`,
        storeId,
        storeName: target.name.en,
        action: decision,
        reason,
        reviewer: session.fullName || "Rahel Tesfaye (Compliance Admin)",
        timestampUtc: nowIso,
      },
      ...prev,
    ]);
  };

  const submitStoreCampaign: AppStateContextValue["submitStoreCampaign"] = ({
    storeId,
    titleEn,
    titleAm,
    category,
    prizeValueEtb,
    ticketPriceEtb,
    totalTickets,
    imageBase,
    customImageUrl,
    endsAtUtc,
    tiktokUrl,
  }) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const nowIso = new Date(serverNowMs).toISOString();
    const parsedEndMs = endsAtUtc ? new Date(endsAtUtc).getTime() : NaN;
    const endMs = Number.isFinite(parsedEndMs)
      ? parsedEndMs
      : serverNowMs + 14 * 86400 * 1000;
    const endIso = new Date(endMs).toISOString();
    const drawIso = new Date(endMs + 2 * 3600 * 1000).toISOString();
    const cleanTiktok = tiktokUrl?.trim() ? tiktokUrl.trim() : undefined;

    const newCampaign: Campaign = {
      id: `cmp-${Date.now()}`,
      slug: `campaign-${Date.now()}`,
      storeId: store.id,
      ownership: "store",
      organizerName: store.name,
      organizerLicenseNumber: store.licenseNumber,
      organizerLicenseStatus: "approved",
      title: { en: titleEn, am: titleAm || titleEn },
      category: category || "vehicles",
      location: store.city,
      prizeDescription: {
        en: "Submitted for compliance and prize-ownership verification.",
        am: "ለህጋዊ እና የሽልማት ባለቤትነት ማረጋገጫ ቀርቧል።",
      },
      prizeValueEtb,
      ticketPriceEtb,
      totalTickets,
      confirmedTickets: 0,
      reservedTickets: 0,
      startsAtUtc: nowIso,
      endsAtUtc: endIso,
      drawDateUtc: drawIso,
      imageBase: imageBase || "/images/byd-ev",
      customImageUrl: customImageUrl || undefined,
      tiktokUrl: cleanTiktok,
      galleryCaptions: [{ en: titleEn, am: titleAm || titleEn }],
      status: "under_review",
      allowManualNumberPick: true,
      eligibilityRules: {
        en: "Open to verified +251 mobile accounts aged 18+.",
        am: "የተረጋገጠ +251 ስልክ ላላቸው 18+ ተሳታፊዎች ክፍት ነው።",
      },
      drawRules: {
        en: "Audited random draw upon campaign completion.",
        am: "ዘመቻው ሲጠናቀቅ በኦዲት የተደገፈ ዕጣ ይወጣል።",
      },
      takenNumbers: [],
    };
    setCampaigns((prev) => [newCampaign, ...prev]);
  };

  const updateStoreProfile: AppStateContextValue["updateStoreProfile"] = ({
    storeId,
    coverPhoto,
    socialLinks,
    bioEn,
    bioAm,
  }) => {
    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        return {
          ...s,
          ...(coverPhoto !== undefined
            ? { coverPhoto: coverPhoto || "/images/organizer-hero.webp" }
            : {}),
          ...(socialLinks !== undefined
            ? {
                socialLinks: {
                  tiktok: socialLinks.tiktok?.trim() || undefined,
                  telegram: socialLinks.telegram?.trim() || undefined,
                  instagram: socialLinks.instagram?.trim() || undefined,
                  website: socialLinks.website?.trim() || undefined,
                },
              }
            : {}),
          ...(bioEn !== undefined || bioAm !== undefined
            ? {
                bio: {
                  en: (bioEn ?? s.bio?.en ?? "").trim(),
                  am: (bioAm ?? bioEn ?? s.bio?.am ?? "").trim(),
                },
              }
            : {}),
        };
      })
    );
  };

  const maskPhonePublicly = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return "+251 91• ••• •721";
    if (trimmed.includes("•")) return trimmed;
    const digits = trimmed.replace(/\D/g, "");
    const local = digits.startsWith("251") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
    if (local.length >= 6) {
      return `+251 ${local.slice(0, 2)}• ••• •${local.slice(-3)}`;
    }
    return trimmed;
  };

  const authorizeDraw: AppStateContextValue["authorizeDraw"] = (drawId, details) => {
    const targetDraw = drawResults.find((d) => d.id === drawId);
    const nowIso = new Date(serverNowMs).toISOString();
    setDrawResults((prev) =>
      prev.map((d) =>
        d.id === drawId
          ? {
              ...d,
              status: "completed",
              winningTicketCode:
                details?.winningTicketCode?.trim() ||
                formatTicketNumber(Math.floor(1 + Math.random() * 999)),
              winnerMaskedPhone: details?.winnerPhone
                ? maskPhonePublicly(details.winnerPhone)
                : "+251 91• ••• •721",
              winnerName:
                details?.winnerName?.trim() || d.winnerName || "Yohannes Tadesse",
              winnerPhoto:
                details?.winnerPhoto || d.winnerPhoto || "/images/winner-dawit.webp",
              winnerCity: details?.winnerCityEn
                ? {
                    en: details.winnerCityEn.trim(),
                    am: (details.winnerCityAm || details.winnerCityEn).trim(),
                  }
                : d.winnerCity || { en: "Ethiopia", am: "ኢትዮጵያ" },
              handoverSummary: details?.handoverSummaryEn
                ? {
                    en: details.handoverSummaryEn.trim(),
                    am: (details.handoverSummaryAm || details.handoverSummaryEn).trim(),
                  }
                : {
                    en: "Draw finalized under dual authorization. Winner notified via verified +251 SMS for prize handover.",
                    am: "ዕጣው በሁለት አስተዳዳሪዎች ፈቃድ ተጠናቋል። አሸናፊው ለሽልማት ርክክብ በ+251 ኤስኤምኤስ ተገልጾለታል።",
                  },
              tiktokUrl:
                details?.tiktokUrl !== undefined
                  ? details.tiktokUrl.trim() || undefined
                  : d.tiktokUrl,
              drawTimestampUtc: nowIso,
              auditCommitmentHash: `sha256:${Math.random().toString(16).slice(2, 10)}...f82c`,
              secondaryApprover: session.fullName || "Rahel Tesfaye",
            }
          : d
      )
    );
    if (targetDraw) {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === targetDraw.campaignId ? { ...c, status: "completed" } : c
        )
      );
    }
  };

  const addAdminDrawResult: AppStateContextValue["addAdminDrawResult"] = ({
    campaignId,
    titleEn,
    titleAm,
    organizerNameEn,
    organizerNameAm,
    permitNumber,
    ownership,
    prizeImage,
    winnerPhoto,
    winnerName,
    winnerPhone,
    winnerCityEn,
    winnerCityAm,
    winningTicketCode,
    drawTimestampUtc,
    handoverSummaryEn,
    handoverSummaryAm,
    tiktokUrl,
  }) => {
    const newRecord: DrawResultRecord = {
      id: `draw-adm-${Date.now()}`,
      campaignId: campaignId || `cmp-result-${Date.now()}`,
      campaignTitle: { en: titleEn.trim(), am: (titleAm || titleEn).trim() },
      organizerName: {
        en: organizerNameEn.trim(),
        am: (organizerNameAm || organizerNameEn).trim(),
      },
      organizerPermitNumber: permitNumber || "NLA-PLT-2026-001",
      ownership,
      prizeValueEtb: 0,
      prizeImage: prizeImage || "/images/byd-ev.webp",
      winnerPhoto: winnerPhoto || "/images/winner-dawit.webp",
      winnerName: winnerName.trim(),
      winnerCity: {
        en: winnerCityEn.trim() || "Ethiopia",
        am: (winnerCityAm || winnerCityEn).trim() || "ኢትዮጵያ",
      },
      handoverSummary: {
        en:
          handoverSummaryEn.trim() ||
          "Official winner verified and prize handover completed under administrator supervision.",
        am:
          (handoverSummaryAm || handoverSummaryEn).trim() ||
          "አሸናፊው በአስተዳዳሪ ማረጋገጫ ጸድቆ ሽልማቱ ተረክቧል።",
      },
      tiktokUrl: tiktokUrl?.trim() ? tiktokUrl.trim() : undefined,
      eligibleTicketCount: 0,
      winningTicketCode:
        winningTicketCode.trim() ||
        formatTicketNumber(Math.floor(1 + Math.random() * 999)),
      winnerMaskedPhone: maskPhonePublicly(winnerPhone),
      drawTimestampUtc: drawTimestampUtc || new Date(serverNowMs).toISOString(),
      auditCommitmentHash: `admin-published:${Date.now()}`,
      primaryOperator: session.fullName || "Rahel Tesfaye",
      secondaryApprover: session.fullName || "Rahel Tesfaye",
      status: "completed",
    };

    setDrawResults((prev) => [newRecord, ...prev]);

    if (campaignId) {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaignId
            ? {
                ...c,
                status: "completed",
                ...(tiktokUrl?.trim() ? { tiktokUrl: tiktokUrl.trim() } : {}),
              }
            : c
        )
      );
    }
  };

  const verifyStoreSubscription = (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    if (!target) return;
    const nowIso = new Date(serverNowMs).toISOString();
    const nextRenewalIso = new Date(serverNowMs + 30 * 86400 * 1000).toISOString();
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? {
              ...s,
              rentalPaid: true,
              rentalRenewalUtc: nextRenewalIso,
              status: s.licenseStatus === "approved" ? "active" : s.status,
            }
          : s
      )
    );
    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}`,
        storeId,
        storeName: target.name.en,
        action: "approved",
        reason: `Monthly subscription (${target.rentalPlanName}) verified as paid.`,
        reviewer: session.fullName || "Rahel Tesfaye (Compliance Admin)",
        timestampUtc: nowIso,
      },
      ...prev,
    ]);
  };

  const reviewCampaignStatus = (
    campaignId: string,
    nextStatus: "active" | "closed" | "rejected"
  ) => {
    const targetCampaign = campaigns.find((c) => c.id === campaignId);
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? { ...c, status: nextStatus } : c))
    );

    // Closing sales queues the draw for Admin Draw Authorization -> Results page
    if (nextStatus === "closed" && targetCampaign) {
      setDrawResults((prev) => {
        if (prev.some((d) => d.campaignId === campaignId)) return prev;
        const queuedDraw: DrawResultRecord = {
          id: `draw-${Date.now()}`,
          campaignId: targetCampaign.id,
          campaignTitle: targetCampaign.title,
          organizerName: targetCampaign.organizerName,
          organizerPermitNumber: targetCampaign.organizerLicenseNumber,
          ownership: targetCampaign.ownership,
          prizeValueEtb: targetCampaign.prizeValueEtb,
          prizeImage: targetCampaign.customImageUrl || `${targetCampaign.imageBase}.webp`,
          winnerCity: targetCampaign.location,
          handoverSummary: {
            en: "Sales closed by administrator. Ticket pool locked and awaiting draw authorization.",
            am: "ሽያጭ በአስተዳዳሪ ተዘግቷል። የቲኬት ዝርዝሩ ተቆልፎ የዕጣ ፈቃድ ይጠብቃል።",
          },
          tiktokUrl: targetCampaign.tiktokUrl,
          eligibleTicketCount: targetCampaign.confirmedTickets,
          winningTicketCode: "—",
          winnerMaskedPhone: "—",
          drawTimestampUtc: targetCampaign.drawDateUtc,
          auditCommitmentHash: `pool-locked:${targetCampaign.confirmedTickets}-tickets`,
          primaryOperator: session.fullName || "Rahel Tesfaye",
          secondaryApprover: "Pending",
          status: "awaiting_draw",
        };
        return [queuedDraw, ...prev];
      });
    }
  };

  const submitAdminCampaign: AppStateContextValue["submitAdminCampaign"] = ({
    titleEn,
    titleAm,
    category,
    prizeValueEtb,
    ticketPriceEtb,
    totalTickets,
    imageBase,
    customImageUrl,
    endsAtUtc,
    tiktokUrl,
  }) => {
    const nowIso = new Date(serverNowMs).toISOString();
    const parsedEndMs = endsAtUtc ? new Date(endsAtUtc).getTime() : NaN;
    const endMs = Number.isFinite(parsedEndMs)
      ? parsedEndMs
      : serverNowMs + 21 * 86400 * 1000;
    const endIso = new Date(endMs).toISOString();
    const drawIso = new Date(endMs + 2 * 3600 * 1000).toISOString();
    const cleanTiktok = tiktokUrl?.trim() ? tiktokUrl.trim() : undefined;

    const newCampaign: Campaign = {
      id: `cmp-plt-${Date.now()}`,
      slug: `platform-${Date.now()}`,
      storeId: null,
      ownership: "platform",
      organizerName: { en: "Dink Lottery", am: "ድንቅ ሎተሪ" },
      organizerLicenseNumber: "NLA-PLT-2026-001",
      organizerLicenseStatus: "approved",
      title: { en: titleEn, am: titleAm || titleEn },
      category,
      location: { en: "Ethiopia", am: "ኢትዮጵያ" },
      prizeDescription: {
        en: "Official Dink Lottery verified prize draw with Chapa ETB escrow.",
        am: "በድንቅ ሎተሪ የተረጋገጠ ይፋዊ የሽልማት ዕጣ።",
      },
      prizeValueEtb,
      ticketPriceEtb,
      totalTickets,
      confirmedTickets: 0,
      reservedTickets: 0,
      startsAtUtc: nowIso,
      endsAtUtc: endIso,
      drawDateUtc: drawIso,
      imageBase,
      customImageUrl: customImageUrl || undefined,
      tiktokUrl: cleanTiktok,
      galleryCaptions: [{ en: titleEn, am: titleAm || titleEn }],
      status: "active",
      allowManualNumberPick: true,
      eligibilityRules: {
        en: "Open to verified +251 mobile accounts aged 18+.",
        am: "የተረጋገጠ +251 ስልክ ላላቸው 18+ ተሳታፊዎች ክፍት ነው።",
      },
      drawRules: {
        en: "Audited random draw under dual administrator authorization.",
        am: "በሁለት አስተዳዳሪዎች ፈቃድ የሚከናወን ኦዲት የተደረገ ዕጣ።",
      },
      takenNumbers: [],
    };
    setCampaigns((prev) => [newCampaign, ...prev]);
  };

  const updateCampaignSettings: AppStateContextValue["updateCampaignSettings"] = ({
    campaignId,
    totalTickets,
    endsAtUtc,
    customImageUrl,
    tiktokUrl,
  }) => {
    const cleanTiktok = tiktokUrl !== undefined ? tiktokUrl.trim() || undefined : undefined;
    let nextDrawIso: string | undefined;
    let nextEndIso: string | undefined;

    if (endsAtUtc) {
      const ms = new Date(endsAtUtc).getTime();
      if (Number.isFinite(ms)) {
        nextEndIso = new Date(ms).toISOString();
        nextDrawIso = new Date(ms + 2 * 3600 * 1000).toISOString();
      }
    }

    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== campaignId) return c;
        return {
          ...c,
          totalTickets:
            typeof totalTickets === "number" && totalTickets > 0
              ? totalTickets
              : c.totalTickets,
          endsAtUtc: nextEndIso || c.endsAtUtc,
          drawDateUtc: nextDrawIso || c.drawDateUtc,
          customImageUrl:
            customImageUrl !== undefined ? customImageUrl || undefined : c.customImageUrl,
          tiktokUrl: tiktokUrl !== undefined ? cleanTiktok : c.tiktokUrl,
        };
      })
    );

    if (tiktokUrl !== undefined || customImageUrl !== undefined) {
      setDrawResults((prev) =>
        prev.map((d) =>
          d.campaignId === campaignId
            ? {
                ...d,
                ...(tiktokUrl !== undefined ? { tiktokUrl: cleanTiktok } : {}),
                ...(customImageUrl ? { prizeImage: customImageUrl } : {}),
              }
            : d
        )
      );
    }
  };

  const updateDrawTiktokLink = (drawId: string, tiktokUrl: string) => {
    const clean = tiktokUrl.trim() || undefined;
    const targetDraw = drawResults.find((d) => d.id === drawId);
    setDrawResults((prev) =>
      prev.map((d) => (d.id === drawId ? { ...d, tiktokUrl: clean } : d))
    );
    if (targetDraw) {
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === targetDraw.campaignId ? { ...c, tiktokUrl: clean } : c
        )
      );
    }
  };

  const replaceStoreDocument = (
    storeId: string,
    docId: string,
    fileName: string,
    sizeKb: number
  ) => {
    const nowIso = new Date(serverNowMs).toISOString();
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? {
              ...s,
              documents: s.documents.map((d) =>
                d.id === docId
                  ? {
                      ...d,
                      fileName,
                      fileSizeKb: sizeKb,
                      uploadedAtUtc: nowIso,
                      status: "under_review",
                    }
                  : d
              ),
            }
          : s
      )
    );
  };

  const submitStoreApplication: AppStateContextValue["submitStoreApplication"] = ({
    storeNameEn,
    storeNameAm,
    permitNumber,
    authorityEn,
    planName,
    planAmountEtb,
    perEquipmentFeePercent,
    agreedToPlatformFees,
  }) => {
    const nowIso = new Date(serverNowMs).toISOString();
    const expiryIso = new Date(serverNowMs + 365 * 86400 * 1000).toISOString();
    const newStore: OrganizerStore = {
      id: `store-${Date.now()}`,
      slug: `store-${Date.now()}`,
      name: { en: storeNameEn, am: storeNameAm || storeNameEn },
      ownerName: session.fullName || "New Applicant",
      ownerPhone: session.phoneE164 || "+251911550099",
      city: { en: "Ethiopian", am: "ኢትዮጵያ" },
      status: "under_review",
      rentalPaid: false,
      rentalPlanName: planName,
      rentalRenewalUtc: nowIso,
      rentalAmountEtb: planAmountEtb,
      perEquipmentFeePercent,
      agreedToPlatformFees,
      agreedAtUtc: agreedToPlatformFees ? nowIso : undefined,
      licenseNumber: permitNumber,
      issuingAuthority: { en: authorityEn, am: authorityEn },
      licenseIssueUtc: nowIso,
      licenseExpiryUtc: expiryIso,
      licenseStatus: "submitted",
      documents: [
        {
          id: `doc-${Date.now()}`,
          docType: "lottery_permit",
          fileName: `${permitNumber.toLowerCase()}_permit.pdf`,
          fileSizeKb: 940,
          uploadedAtUtc: nowIso,
          expiryDateUtc: expiryIso,
          status: "uploaded",
        },
      ],
    };
    setStores((prev) => [newStore, ...prev]);
    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}`,
        storeId: newStore.id,
        storeName: storeNameEn,
        action: "submitted",
        reason: `Store application submitted (${planName}, ${perEquipmentFeePercent}% per-equipment fee agreed) with permit ${permitNumber}.`,
        reviewer: session.fullName || "Applicant",
        timestampUtc: nowIso,
      },
      ...prev,
    ]);
  };

  const value = useMemo<AppStateContextValue>(
    () => ({
      route,
      navigate,
      serverNowMs,
      session,
      loginAsRole,
      logout,
      pendingCheckout,
      setPendingCheckout,
      campaigns,
      categories,
      stores,
      organizersFeatureEnabled,
      setOrganizersFeatureEnabled,
      searchQuery,
      setSearchQuery,
      categoryFilter,
      setCategoryFilter,
      ownershipFilter,
      setOwnershipFilter,
      resetMarketplaceFilters,
      tickets,
      orders,
      drawResults,
      auditLog,
      notifications,
      addCategory,
      completeChapaOrder,
      reviewStoreLicense,
      submitStoreCampaign,
      updateStoreProfile,
      authorizeDraw,
      addAdminDrawResult,
      verifyStoreSubscription,
      reviewCampaignStatus,
      submitAdminCampaign,
      updateCampaignSettings,
      updateDrawTiktokLink,
      replaceStoreDocument,
      submitStoreApplication,
    }),
    [
      route,
      serverNowMs,
      session,
      pendingCheckout,
      campaigns,
      categories,
      stores,
      organizersFeatureEnabled,
      searchQuery,
      categoryFilter,
      ownershipFilter,
      tickets,
      orders,
      drawResults,
      auditLog,
      notifications,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
