import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  INITIAL_AUDIT_LOG,
  INITIAL_CAMPAIGNS,
  INITIAL_DRAW_RESULTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_STORES,
  INITIAL_TICKETS,
  SERVER_ANCHOR_UTC,
} from "../data/mockMarketplace";
import {
  buildPaymentSmsConfirmation,
  buildWinnerNotificationPayload,
  formatPhoneDisplay,
  formatTicketNumber,
  parseTicketNumberFromCode,
} from "../lib/utils";
import type {
  AppNotification,
  AuthSession,
  BilingualText,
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
  WinnerNotificationDispatch,
  WinnerNotificationPreferences,
} from "../types/lottery";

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
  platformTitle: BilingualText;
  updatePlatformTitle: (next: { en: string; am?: string }) => void;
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
  notificationPrefs: WinnerNotificationPreferences;
  updateNotificationPrefs: (prefs: Partial<WinnerNotificationPreferences>) => void;
  winnerDispatches: WinnerNotificationDispatch[];
  addCategory: (params: { nameEn: string; nameAm?: string }) => CategoryItem;
  completeChapaOrder: (params: {
    campaignId: string;
    ticketNumbers: number[];
    quantity: number;
    outcome: "paid" | "pending" | "failed";
  }) => { order: CustomerOrder; issuedTickets: CustomerTicket[] };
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
      winnerEmail?: string;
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
    winnerEmail?: string;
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
    titleEn?: string;
    titleAm?: string;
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

  const [campaigns, setCampaigns] = useState<Campaign[]>(INITIAL_CAMPAIGNS);
  const [categories, setCategories] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [stores, setStores] = useState<OrganizerStore[]>(INITIAL_STORES);
  const [platformTitle, setPlatformTitle] = useState<BilingualText>({
    en: "Dink Lottery",
    am: "ድንቅ ሎተሪ",
  });
  const [organizersFeatureEnabled, setOrganizersFeatureEnabledState] = useState<boolean>(true);

  useEffect(() => {
    if (typeof document !== "undefined" && platformTitle.en.trim()) {
      document.title = platformTitle.en.trim();
    }
  }, [platformTitle.en]);

  const updatePlatformTitle: AppStateContextValue["updatePlatformTitle"] = ({ en, am }) => {
    const cleanEn = en.trim() || "Dink Lottery";
    const cleanAm = (am ?? en).trim() || "ድንቅ ሎተሪ";
    const nextTitle: BilingualText = { en: cleanEn, am: cleanAm };
    setPlatformTitle(nextTitle);

    const platformCampaignIds = new Set(
      campaigns.filter((c) => c.ownership === "platform").map((c) => c.id)
    );
    setCampaigns((prev) =>
      prev.map((c) =>
        c.ownership === "platform" ? { ...c, organizerName: nextTitle } : c
      )
    );
    setDrawResults((prev) =>
      prev.map((d) =>
        d.ownership === "platform" ? { ...d, organizerName: nextTitle } : d
      )
    );
    setTickets((prev) =>
      prev.map((tkt) =>
        platformCampaignIds.has(tkt.campaignId)
          ? { ...tkt, organizerName: nextTitle }
          : tkt
      )
    );
  };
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
  const [tickets, setTickets] = useState<CustomerTicket[]>(INITIAL_TICKETS);
  const [orders, setOrders] = useState<CustomerOrder[]>(INITIAL_ORDERS);
  const [drawResults, setDrawResults] = useState<DrawResultRecord[]>(INITIAL_DRAW_RESULTS);
  const [auditLog, setAuditLog] = useState<LicenseReviewAuditItem[]>(INITIAL_AUDIT_LOG);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [notificationPrefs, setNotificationPrefs] = useState<WinnerNotificationPreferences>({
    smsEnabled: true,
    emailEnabled: true,
    email: "hanna.kebede@dinklottery.et",
    phoneE164: "+251911245810",
  });
  const [winnerDispatches, setWinnerDispatches] = useState<WinnerNotificationDispatch[]>(() =>
    INITIAL_DRAW_RESULTS.filter((d) => d.status === "completed").map((d) => {
      const payload = buildWinnerNotificationPayload({
        campaignTitleEn: d.campaignTitle.en,
        campaignTitleAm: d.campaignTitle.am,
        winnerName: d.winnerName || "Verified Winner",
        ticketCode: d.winningTicketCode,
      });
      return {
        id: `win-disp-init-${d.id}`,
        drawId: d.id,
        campaignId: d.campaignId,
        campaignTitle: d.campaignTitle,
        ticketNumber: payload.ticketNumber,
        ticketCode: payload.normalizedTicketCode,
        smsCode: payload.smsCode,
        winnerName: d.winnerName || "Verified Winner",
        recipientPhone: d.winnerMaskedPhone,
        channels: ["sms"],
        smsMessage: payload.smsMessage,
        dispatchedAtUtc: d.drawTimestampUtc,
        status: "sent",
      };
    })
  );
  const dispatchedMatchKeysRef = useRef<Set<string>>(new Set());

  const updateNotificationPrefs: AppStateContextValue["updateNotificationPrefs"] = (next) => {
    setNotificationPrefs((prev) => ({
      ...prev,
      ...next,
    }));
  };

  // Automated ticket-to-winner matcher: sends SMS and/or Email whenever a completed result on ResultsPage matches a customer's ticket
  useEffect(() => {
    const completedDraws = drawResults.filter((d) => d.status === "completed");
    const newDispatches: WinnerNotificationDispatch[] = [];
    const newNotifications: AppNotification[] = [];

    for (const draw of completedDraws) {
      const winningNum = parseTicketNumberFromCode(draw.winningTicketCode);
      const drawCodeUpper = draw.winningTicketCode.trim().toUpperCase();

      for (const tkt of tickets) {
        const isCampaignMatch = tkt.campaignId === draw.campaignId;
        const isTicketMatch =
          (winningNum !== null && tkt.ticketNumber === winningNum) ||
          tkt.ticketCode.trim().toUpperCase() === drawCodeUpper;

        if (!isCampaignMatch || !isTicketMatch) continue;

        const matchKey = `${draw.id}:${tkt.id}`;
        if (dispatchedMatchKeysRef.current.has(matchKey)) continue;
        dispatchedMatchKeysRef.current.add(matchKey);

        const activePhone =
          notificationPrefs.phoneE164.trim() || session.phoneE164 || "+251911245810";
        const activeEmail = notificationPrefs.email.trim();
        const channels: Array<"sms" | "email"> = [];
        if (notificationPrefs.smsEnabled && activePhone) channels.push("sms");
        if (notificationPrefs.emailEnabled && activeEmail) channels.push("email");
        if (channels.length === 0) channels.push("sms");

        const payload = buildWinnerNotificationPayload({
          campaignTitleEn: draw.campaignTitle.en,
          campaignTitleAm: draw.campaignTitle.am,
          winnerName: session.fullName || draw.winnerName || "Valued Customer",
          ticketCode: formatTicketNumber(tkt.ticketNumber),
          brandName: platformTitle.en,
        });
        const nowIso = new Date(serverNowMs).toISOString();

        newDispatches.push({
          id: `win-disp-${Date.now()}-${tkt.id}`,
          drawId: draw.id,
          campaignId: draw.campaignId,
          campaignTitle: draw.campaignTitle,
          ticketNumber: tkt.ticketNumber,
          ticketCode: payload.normalizedTicketCode,
          smsCode: payload.smsCode,
          winnerName: session.fullName || draw.winnerName || "Valued Customer",
          recipientPhone: channels.includes("sms") ? formatPhoneDisplay(activePhone) : undefined,
          recipientEmail: channels.includes("email") ? activeEmail : undefined,
          channels,
          smsMessage: channels.includes("sms") ? payload.smsMessage : undefined,
          emailSubject: channels.includes("email") ? payload.emailSubject : undefined,
          emailBody: channels.includes("email") ? payload.emailBody : undefined,
          dispatchedAtUtc: nowIso,
          matchedCustomerTicketId: tkt.id,
          status: "sent",
        });

        const channelLabelsEn = channels
          .map((c) => (c === "sms" ? `SMS (${formatPhoneDisplay(activePhone)})` : `Email (${activeEmail})`))
          .join(" & ");
        const channelLabelsAm = channels
          .map((c) => (c === "sms" ? `ኤስኤምኤስ (${formatPhoneDisplay(activePhone)})` : `ኢሜይል (${activeEmail})`))
          .join(" እና ");

        newNotifications.push({
          id: `notif-win-${Date.now()}-${tkt.id}`,
          title: {
            en: `WINNER ALERT! Ticket ${payload.normalizedTicketCode} won ${draw.campaignTitle.en}`,
            am: `የአሸናፊ ማሳወቂያ! ቲኬት ${payload.normalizedTicketCode} የ${draw.campaignTitle.am} አሸናፊ ሆኗል`,
          },
          body: {
            en: `Automated notification sent via ${channelLabelsEn}: "${payload.smsMessage}"`,
            am: `ራስ-ሰር ማሳወቂያ በ${channelLabelsAm} ተልኳል፦ "${payload.smsMessage}"`,
          },
          createdAtUtc: nowIso,
          read: false,
          kind: "success",
        });

        toast.success(
          `Winner alert sent (${channels.map((c) => c.toUpperCase()).join(" + ")}) for ticket ${payload.normalizedTicketCode}!`
        );
      }
    }

    if (newDispatches.length > 0) {
      setWinnerDispatches((prev) => {
        const matchedDrawIds = new Set(newDispatches.map((d) => d.drawId));
        return [
          ...newDispatches,
          ...prev.filter((existing) => !matchedDrawIds.has(existing.drawId) || Boolean(existing.matchedCustomerTicketId)),
        ];
      });
    }
    if (newNotifications.length > 0) {
      setNotifications((prev) => [...newNotifications, ...prev]);
    }
  }, [drawResults, tickets, notificationPrefs, session.fullName, session.phoneE164, serverNowMs, platformTitle.en]);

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
        email: "hanna.kebede@dinklottery.et",
        phoneVerified: true,
      },
      store_owner: {
        isAuthenticated: true,
        role: "store_owner",
        fullName: fullName || "Dawit Mekonnen",
        phoneE164: phoneE164 || "+251911650412",
        email: "dawit@abyssiniamobility.et",
        phoneVerified: true,
        storeId: "store-abyssinia",
      },
      admin: {
        isAuthenticated: true,
        role: "admin",
        fullName: fullName || "Rahel Tesfaye",
        phoneE164: phoneE164 || "+251911000100",
        email: "rahel@dinklottery.et",
        phoneVerified: true,
      },
    };
    setSession(defaults[role]);
    setNotificationPrefs((prev) => ({
      ...prev,
      phoneE164: defaults[role].phoneE164 || prev.phoneE164,
      email: defaults[role].email || prev.email,
    }));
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
      outcome === "paid"
        ? buildPaymentSmsConfirmation(assignedNumbers, platformTitle.en)
        : null;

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
            am: `ከ${smsConfirmation.sender} (${platformTitle.am}) ኤስኤምኤስ ተልኳል`,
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
    const finalWinningCode =
      details?.winningTicketCode?.trim() ||
      formatTicketNumber(Math.floor(1 + Math.random() * 999));
    const finalWinnerName =
      details?.winnerName?.trim() || targetDraw?.winnerName || "Yohannes Tadesse";
    const finalMaskedPhone = details?.winnerPhone
      ? maskPhonePublicly(details.winnerPhone)
      : "+251 91• ••• •721";

    setDrawResults((prev) =>
      prev.map((d) =>
        d.id === drawId
          ? {
              ...d,
              status: "completed",
              winningTicketCode: finalWinningCode,
              winnerMaskedPhone: finalMaskedPhone,
              winnerName: finalWinnerName,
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

      const payload = buildWinnerNotificationPayload({
        campaignTitleEn: targetDraw.campaignTitle.en,
        campaignTitleAm: targetDraw.campaignTitle.am,
        winnerName: finalWinnerName,
        ticketCode: finalWinningCode,
        brandName: platformTitle.en,
      });
      const channels: Array<"sms" | "email"> = ["sms"];
      if (details?.winnerEmail?.trim()) channels.push("email");

      setWinnerDispatches((prev) => [
        {
          id: `win-disp-auth-${Date.now()}`,
          drawId: targetDraw.id,
          campaignId: targetDraw.campaignId,
          campaignTitle: targetDraw.campaignTitle,
          ticketNumber: payload.ticketNumber,
          ticketCode: payload.normalizedTicketCode,
          smsCode: payload.smsCode,
          winnerName: finalWinnerName,
          recipientPhone: finalMaskedPhone,
          recipientEmail: details?.winnerEmail?.trim() || undefined,
          channels,
          smsMessage: payload.smsMessage,
          emailSubject: channels.includes("email") ? payload.emailSubject : undefined,
          emailBody: channels.includes("email") ? payload.emailBody : undefined,
          dispatchedAtUtc: nowIso,
          status: "sent",
        },
        ...prev.filter((d) => d.drawId !== targetDraw.id),
      ]);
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
    winnerEmail,
    winnerCityEn,
    winnerCityAm,
    winningTicketCode,
    drawTimestampUtc,
    handoverSummaryEn,
    handoverSummaryAm,
    tiktokUrl,
  }) => {
    const newDrawId = `draw-adm-${Date.now()}`;
    const finalCampaignId = campaignId || `cmp-result-${Date.now()}`;
    const finalWinningCode =
      winningTicketCode.trim() ||
      formatTicketNumber(Math.floor(1 + Math.random() * 999));
    const finalMaskedPhone = maskPhonePublicly(winnerPhone);
    const finalTimestamp = drawTimestampUtc || new Date(serverNowMs).toISOString();

    const newRecord: DrawResultRecord = {
      id: newDrawId,
      campaignId: finalCampaignId,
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
      winningTicketCode: finalWinningCode,
      winnerMaskedPhone: finalMaskedPhone,
      drawTimestampUtc: finalTimestamp,
      auditCommitmentHash: `admin-published:${Date.now()}`,
      primaryOperator: session.fullName || "Rahel Tesfaye",
      secondaryApprover: session.fullName || "Rahel Tesfaye",
      status: "completed",
    };

    setDrawResults((prev) => [newRecord, ...prev]);

    const payload = buildWinnerNotificationPayload({
      campaignTitleEn: newRecord.campaignTitle.en,
      campaignTitleAm: newRecord.campaignTitle.am,
      winnerName: newRecord.winnerName || "Verified Winner",
      ticketCode: finalWinningCode,
      brandName: platformTitle.en,
    });
    const channels: Array<"sms" | "email"> = ["sms"];
    if (winnerEmail?.trim()) channels.push("email");

    setWinnerDispatches((prev) => [
      {
        id: `win-disp-adm-${Date.now()}`,
        drawId: newDrawId,
        campaignId: finalCampaignId,
        campaignTitle: newRecord.campaignTitle,
        ticketNumber: payload.ticketNumber,
        ticketCode: payload.normalizedTicketCode,
        smsCode: payload.smsCode,
        winnerName: newRecord.winnerName || "Verified Winner",
        recipientPhone: finalMaskedPhone,
        recipientEmail: winnerEmail?.trim() || undefined,
        channels,
        smsMessage: payload.smsMessage,
        emailSubject: channels.includes("email") ? payload.emailSubject : undefined,
        emailBody: channels.includes("email") ? payload.emailBody : undefined,
        dispatchedAtUtc: new Date(serverNowMs).toISOString(),
        status: "sent",
      },
      ...prev,
    ]);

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
      organizerName: platformTitle,
      organizerLicenseNumber: "NLA-PLT-2026-001",
      organizerLicenseStatus: "approved",
      title: { en: titleEn, am: titleAm || titleEn },
      category,
      location: { en: "Ethiopia", am: "ኢትዮጵያ" },
      prizeDescription: {
        en: `Official ${platformTitle.en} verified prize draw with Chapa ETB escrow.`,
        am: `በ${platformTitle.am} የተረጋገጠ ይፋዊ የሽልማት ዕጣ።`,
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
    titleEn,
    titleAm,
    totalTickets,
    endsAtUtc,
    customImageUrl,
    tiktokUrl,
  }) => {
    const cleanTiktok = tiktokUrl !== undefined ? tiktokUrl.trim() || undefined : undefined;
    const cleanTitleEn = titleEn?.trim();
    const cleanTitleAm = titleAm?.trim();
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
          ...(cleanTitleEn
            ? {
                title: {
                  en: cleanTitleEn,
                  am: cleanTitleAm || cleanTitleEn,
                },
              }
            : {}),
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

    if (
      cleanTitleEn ||
      tiktokUrl !== undefined ||
      customImageUrl !== undefined
    ) {
      setDrawResults((prev) =>
        prev.map((d) =>
          d.campaignId === campaignId
            ? {
                ...d,
                ...(cleanTitleEn
                  ? {
                      campaignTitle: {
                        en: cleanTitleEn,
                        am: cleanTitleAm || cleanTitleEn,
                      },
                    }
                  : {}),
                ...(tiktokUrl !== undefined ? { tiktokUrl: cleanTiktok } : {}),
                ...(customImageUrl ? { prizeImage: customImageUrl } : {}),
              }
            : d
        )
      );
    }

    if (cleanTitleEn) {
      const updatedTitle = {
        en: cleanTitleEn,
        am: cleanTitleAm || cleanTitleEn,
      };
      setTickets((prev) =>
        prev.map((tkt) =>
          tkt.campaignId === campaignId
            ? { ...tkt, campaignTitle: updatedTitle }
            : tkt
        )
      );
      setOrders((prev) =>
        prev.map((ord) =>
          ord.campaignId === campaignId
            ? { ...ord, campaignTitle: updatedTitle }
            : ord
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
      platformTitle,
      updatePlatformTitle,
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
      notificationPrefs,
      updateNotificationPrefs,
      winnerDispatches,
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
      platformTitle,
      organizersFeatureEnabled,
      searchQuery,
      categoryFilter,
      ownershipFilter,
      tickets,
      orders,
      drawResults,
      auditLog,
      notifications,
      notificationPrefs,
      winnerDispatches,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
