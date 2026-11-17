import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Tag,
  Type,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { ProgressBar } from "../components/ProgressBar";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/Tabs";
import { useAppState } from "../context/AppStateContext";
import { daysUntil, formatDateOnly, formatDateTime, formatETB, formatTicketNumber } from "../lib/utils";
import type {
  Campaign,
  CampaignCategory,
  DrawResultRecord,
  LanguageCode,
  LicenseReviewAuditItem,
  OrganizerStore,
} from "../types/lottery";

type ReviewDecision = "approved" | "rejected" | "additional_docs" | "revoked";

export const AdminDashboard: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const {
    stores,
    campaigns,
    categories,
    drawResults,
    auditLog,
    platformTitle,
    updatePlatformTitle,
    organizersFeatureEnabled,
    setOrganizersFeatureEnabled,
    serverNowMs,
    navigate,
    addCategory,
    reviewStoreLicense,
    verifyStoreSubscription,
    reviewCampaignStatus,
    submitAdminCampaign,
    updateCampaignSettings,
    updateDrawTiktokLink,
    authorizeDraw,
    addAdminDrawResult,
  } = useAppState();

  const toLocalDateTimeInput = (msOrIso: number | string) => {
    const d = new Date(msOrIso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [pendingDecision, setPendingDecision] = useState<{
    store: OrganizerStore;
    decision: ReviewDecision;
  } | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonError, setReasonError] = useState("");

  // Category creation state (inside Campaigns tab)
  const [newCatEn, setNewCatEn] = useState("");
  const [newCatAm, setNewCatAm] = useState("");

  // New platform draw modal state
  const [newCampaignOpen, setNewCampaignOpen] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [titleAm, setTitleAm] = useState("");
  const [category, setCategory] = useState<CampaignCategory>("vehicles");
  const [imageBase, setImageBase] = useState("/images/byd-ev");
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>("");
  const [prizeValue, setPrizeValue] = useState("3500000");
  const [ticketPrice, setTicketPrice] = useState("400");
  const [totalTickets, setTotalTickets] = useState("9000");
  const [closingLocal, setClosingLocal] = useState(() =>
    toLocalDateTimeInput(Date.now() + 14 * 86400 * 1000)
  );
  const [tiktokUrl, setTiktokUrl] = useState("");

  // Global lottery platform title editor state
  const [brandTitleEn, setBrandTitleEn] = useState(platformTitle.en);
  const [brandTitleAm, setBrandTitleAm] = useState(platformTitle.am);

  useEffect(() => {
    setBrandTitleEn(platformTitle.en);
    setBrandTitleAm(platformTitle.am);
  }, [platformTitle.en, platformTitle.am]);

  // Edit existing campaign settings modal state
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [editTitleEn, setEditTitleEn] = useState("");
  const [editTitleAm, setEditTitleAm] = useState("");
  const [editTotalTickets, setEditTotalTickets] = useState("");
  const [editClosingLocal, setEditClosingLocal] = useState("");
  const [editTiktokUrl, setEditTiktokUrl] = useState("");
  const [editUploadedImageUrl, setEditUploadedImageUrl] = useState<string>("");

  // Quick TikTok URL inputs on Draws & Results tab
  const [drawTiktokDrafts, setDrawTiktokDrafts] = useState<Record<string, string>>({});

  // Add Winner / Result modal state (Admin publishes directly to public Results page)
  const [addResultOpen, setAddResultOpen] = useState(false);
  const [resLinkedCampaignId, setResLinkedCampaignId] = useState("");
  const [resTitleEn, setResTitleEn] = useState("");
  const [resTitleAm, setResTitleAm] = useState("");
  const [resOrganizerKey, setResOrganizerKey] = useState("platform");
  const [resPrizeImage, setResPrizeImage] = useState("/images/byd-ev.webp");
  const [resPrizeUploaded, setResPrizeUploaded] = useState("");
  const [resWinnerName, setResWinnerName] = useState("");
  const [resWinnerPhone, setResWinnerPhone] = useState("+251 911 ");
  const [resWinnerEmail, setResWinnerEmail] = useState("");
  const [resWinnerCityEn, setResWinnerCityEn] = useState("Ethiopian");
  const [resWinnerCityAm, setResWinnerCityAm] = useState("ኢትዮጵያ");
  const [resWinningCode, setResWinningCode] = useState("DN-492");
  const [resWinnerPhoto, setResWinnerPhoto] = useState("/images/winner-dawit.webp");
  const [resWinnerUploaded, setResWinnerUploaded] = useState("");
  const [resDrawLocal, setResDrawLocal] = useState(() =>
    toLocalDateTimeInput(Date.now())
  );
  const [resHandoverEn, setResHandoverEn] = useState(
    "Verified winner contacted via +251 SMS and prize officially handed over under administrator supervision."
  );
  const [resHandoverAm, setResHandoverAm] = useState(
    "አሸናፊው በተረጋገጠ +251 ስልክ ተገልጾለት ሽልማቱ በአስተዳዳሪዎች ቁጥጥር በይፋ ተረክቧል።"
  );
  const [resTiktokUrl, setResTiktokUrl] = useState("");

  // Authorize pending draw modal state
  const [authorizingDraw, setAuthorizingDraw] = useState<DrawResultRecord | null>(null);
  const [authWinnerName, setAuthWinnerName] = useState("");
  const [authWinnerPhone, setAuthWinnerPhone] = useState("+251 911 ");
  const [authWinnerEmail, setAuthWinnerEmail] = useState("");
  const [authWinnerCityEn, setAuthWinnerCityEn] = useState("Ethiopian");
  const [authWinnerCityAm, setAuthWinnerCityAm] = useState("ኢትዮጵያ");
  const [authWinningCode, setAuthWinningCode] = useState("");
  const [authWinnerPhoto, setAuthWinnerPhoto] = useState("/images/winner-dawit.webp");
  const [authWinnerUploaded, setAuthWinnerUploaded] = useState("");
  const [authHandoverEn, setAuthHandoverEn] = useState("");
  const [authHandoverAm, setAuthHandoverAm] = useState("");
  const [authTiktokUrl, setAuthTiktokUrl] = useState("");

  const pendingLicenseCount = stores.filter(
    (s) =>
      s.licenseStatus === "submitted" ||
      s.licenseStatus === "under_review" ||
      s.licenseStatus === "additional_docs"
  ).length;
  const liveCampaignsCount = campaigns.filter(
    (c) => c.status === "active"
  ).length;
  const pendingDrawsCount = drawResults.filter(
    (d) => d.status === "awaiting_draw"
  ).length;

  // Platform financial aggregates across all campaigns & organizer stores
  const revenueSummary = useMemo(() => {
    const totalGrossSales = campaigns.reduce(
      (sum, c) => sum + c.confirmedTickets * c.ticketPriceEtb,
      0
    );
    const totalMonthlySubs = stores
      .filter((s) => s.rentalPaid)
      .reduce((sum, s) => sum + s.rentalAmountEtb, 0);

    const storeBreakdown = stores.map((store) => {
      const storeCampaigns = campaigns.filter((c) => c.storeId === store.id);
      const grossSales = storeCampaigns.reduce(
        (sum, c) => sum + c.confirmedTickets * c.ticketPriceEtb,
        0
      );
      const equipmentFeesEarned = Math.round(
        grossSales * (store.perEquipmentFeePercent / 100)
      );
      return {
        store,
        grossSales,
        equipmentFeesEarned,
      };
    });

    const totalEquipmentFees = storeBreakdown.reduce(
      (sum, r) => sum + r.equipmentFeesEarned,
      0
    );

    return {
      totalGrossSales,
      totalMonthlySubs,
      totalEquipmentFees,
      totalPlatformEarned: totalMonthlySubs + totalEquipmentFees,
      storeBreakdown,
    };
  }, [campaigns, stores]);

  const openDecisionModal = (store: OrganizerStore, decision: ReviewDecision) => {
    setPendingDecision({ store, decision });
    setReasonText("");
    setReasonError("");
  };

  const submitDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDecision) return;
    if (!reasonText.trim()) {
      setReasonError(t("adminDashboard.reasonRequiredError"));
      return;
    }
    reviewStoreLicense({
      storeId: pendingDecision.store.id,
      decision: pendingDecision.decision,
      reason: reasonText.trim(),
    });
    toast.success(
      `${pendingDecision.store.name[lang]} — ${t(`status.${pendingDecision.decision}`)}`
    );
    setPendingDecision(null);
  };

  const handleImageUpload = (
    file: File | undefined,
    onLoaded: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatEn.trim()) return;
    const created = addCategory({
      nameEn: newCatEn.trim(),
      nameAm: newCatAm.trim() || newCatEn.trim(),
    });
    setCategory(created.id);
    setNewCatEn("");
    setNewCatAm("");
    toast.success(t("adminDashboard.categoryAddedToast"));
  };

  const handleCreatePlatformCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || Number(ticketPrice) <= 0 || Number(totalTickets) <= 0) {
      return;
    }
    submitAdminCampaign({
      titleEn: titleEn.trim(),
      titleAm: titleAm.trim() || titleEn.trim(),
      category,
      prizeValueEtb: Number(prizeValue),
      ticketPriceEtb: Number(ticketPrice),
      totalTickets: Number(totalTickets),
      imageBase,
      customImageUrl: uploadedImageUrl || undefined,
      endsAtUtc: closingLocal ? new Date(closingLocal).toISOString() : undefined,
      tiktokUrl: tiktokUrl.trim() || undefined,
    });
    setNewCampaignOpen(false);
    setTitleEn("");
    setTitleAm("");
    setUploadedImageUrl("");
    setTiktokUrl("");
    toast.success(t("adminDashboard.campaignCreatedToast"));
  };

  const handleSavePlatformTitle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandTitleEn.trim()) return;
    updatePlatformTitle({
      en: brandTitleEn.trim(),
      am: brandTitleAm.trim() || brandTitleEn.trim(),
    });
    toast.success(t("adminDashboard.lotteryTitleSavedToast"));
  };

  const handleResetPlatformTitle = () => {
    updatePlatformTitle({ en: "Dink Lottery", am: "ድንቅ ሎተሪ" });
    setBrandTitleEn("Dink Lottery");
    setBrandTitleAm("ድንቅ ሎተሪ");
    toast.success(t("adminDashboard.lotteryTitleSavedToast"));
  };

  const openEditCampaignModal = (cmp: Campaign) => {
    setEditingCampaign(cmp);
    setEditTitleEn(cmp.title.en);
    setEditTitleAm(cmp.title.am);
    setEditTotalTickets(String(cmp.totalTickets));
    setEditClosingLocal(toLocalDateTimeInput(cmp.endsAtUtc));
    setEditTiktokUrl(cmp.tiktokUrl || "");
    setEditUploadedImageUrl(cmp.customImageUrl || "");
  };

  const handleSaveCampaignEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampaign) return;
    updateCampaignSettings({
      campaignId: editingCampaign.id,
      titleEn: editTitleEn.trim() || editingCampaign.title.en,
      titleAm: editTitleAm.trim() || editTitleEn.trim() || editingCampaign.title.am,
      totalTickets: Number(editTotalTickets) || editingCampaign.totalTickets,
      endsAtUtc: editClosingLocal
        ? new Date(editClosingLocal).toISOString()
        : undefined,
      customImageUrl: editUploadedImageUrl,
      tiktokUrl: editTiktokUrl,
    });
    toast.success(t("adminDashboard.campaignUpdatedToast"));
    setEditingCampaign(null);
  };

  const openAddResultModal = () => {
    setResLinkedCampaignId("");
    setResTitleEn("");
    setResTitleAm("");
    setResOrganizerKey("platform");
    setResPrizeImage("/images/byd-ev.webp");
    setResPrizeUploaded("");
    setResWinnerName("");
    setResWinnerPhone("+251 911 ");
    setResWinnerEmail("");
    setResWinnerCityEn("Ethiopian");
    setResWinnerCityAm("ኢትዮጵያ");
    setResWinningCode(formatTicketNumber(Math.floor(1 + Math.random() * 999)));
    setResWinnerPhoto("/images/winner-dawit.webp");
    setResWinnerUploaded("");
    setResDrawLocal(toLocalDateTimeInput(serverNowMs));
    setResHandoverEn(
      "Verified winner contacted via +251 SMS and prize officially handed over under administrator supervision."
    );
    setResHandoverAm(
      "አሸናፊው በተረጋገጠ +251 ስልክ ተገልጾለት ሽልማቱ በአስተዳዳሪዎች ቁጥጥር በይፋ ተረክቧል።"
    );
    setResTiktokUrl("");
    setAddResultOpen(true);
  };

  const handlePrefillResultCampaign = (cmpId: string) => {
    setResLinkedCampaignId(cmpId);
    if (!cmpId) return;
    const found = campaigns.find((c) => c.id === cmpId);
    if (!found) return;
    setResTitleEn(found.title.en);
    setResTitleAm(found.title.am);
    setResOrganizerKey(found.storeId || "platform");
    setResPrizeImage(found.customImageUrl || `${found.imageBase}.webp`);
    setResPrizeUploaded(found.customImageUrl || "");
    setResTiktokUrl(found.tiktokUrl || "");
  };

  const handlePublishAdminResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitleEn.trim() || !resWinnerName.trim() || !resWinningCode.trim()) {
      return;
    }
    const selectedStore =
      resOrganizerKey !== "platform"
        ? stores.find((s) => s.id === resOrganizerKey)
        : undefined;

    addAdminDrawResult({
      campaignId: resLinkedCampaignId || undefined,
      titleEn: resTitleEn.trim(),
      titleAm: resTitleAm.trim() || resTitleEn.trim(),
      organizerNameEn: selectedStore ? selectedStore.name.en : platformTitle.en,
      organizerNameAm: selectedStore ? selectedStore.name.am : platformTitle.am,
      permitNumber: selectedStore ? selectedStore.licenseNumber : "NLA-PLT-2026-001",
      ownership: selectedStore ? "store" : "platform",
      prizeImage: resPrizeUploaded || resPrizeImage,
      winnerPhoto: resWinnerUploaded || resWinnerPhoto,
      winnerName: resWinnerName.trim(),
      winnerPhone: resWinnerPhone.trim(),
      winnerEmail: resWinnerEmail.trim() || undefined,
      winnerCityEn: resWinnerCityEn.trim() || "Ethiopian",
      winnerCityAm: resWinnerCityAm.trim() || resWinnerCityEn.trim() || "ኢትዮጵያ",
      winningTicketCode: resWinningCode.trim(),
      drawTimestampUtc: resDrawLocal
        ? new Date(resDrawLocal).toISOString()
        : new Date(serverNowMs).toISOString(),
      handoverSummaryEn: resHandoverEn.trim(),
      handoverSummaryAm: resHandoverAm.trim() || resHandoverEn.trim(),
      tiktokUrl: resTiktokUrl.trim() || undefined,
    });
    setAddResultOpen(false);
    toast.success(t("adminDashboard.resultPublishedToast"));
  };

  const openAuthorizeModal = (draw: DrawResultRecord) => {
    setAuthorizingDraw(draw);
    setAuthWinnerName(draw.winnerName || "");
    setAuthWinnerPhone("+251 911 ");
    setAuthWinnerEmail("");
    setAuthWinnerCityEn(draw.winnerCity?.en || "Ethiopian");
    setAuthWinnerCityAm(draw.winnerCity?.am || "ኢትዮጵያ");
    setAuthWinningCode(
      draw.winningTicketCode && draw.winningTicketCode !== "—"
        ? draw.winningTicketCode
        : formatTicketNumber(Math.floor(1 + Math.random() * 999))
    );
    setAuthWinnerPhoto(draw.winnerPhoto || "/images/winner-dawit.webp");
    setAuthWinnerUploaded("");
    setAuthHandoverEn(
      "Draw finalized under administrator authorization. Winner notified via verified +251 SMS for prize handover."
    );
    setAuthHandoverAm(
      "ዕጣው በአስተዳዳሪ ፈቃድ ተጠናቋል። አሸናፊው ለሽልማት ርክክብ በ+251 ኤስኤምኤስ ተገልጾለታል።"
    );
    setAuthTiktokUrl(draw.tiktokUrl || "");
  };

  const handleConfirmAuthorizeDraw = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorizingDraw) return;
    authorizeDraw(authorizingDraw.id, {
      winnerName: authWinnerName.trim() || undefined,
      winnerPhone: authWinnerPhone.trim() || undefined,
      winnerEmail: authWinnerEmail.trim() || undefined,
      winningTicketCode: authWinningCode.trim() || undefined,
      winnerPhoto: authWinnerUploaded || authWinnerPhoto,
      winnerCityEn: authWinnerCityEn.trim() || undefined,
      winnerCityAm: authWinnerCityAm.trim() || undefined,
      handoverSummaryEn: authHandoverEn.trim() || undefined,
      handoverSummaryAm: authHandoverAm.trim() || undefined,
      tiktokUrl: authTiktokUrl,
    });
    toast.success(t("adminDashboard.drawAuthorizedToast"));
    setAuthorizingDraw(null);
  };

  const licenseColumns: DataTableColumn<OrganizerStore>[] = [
    {
      key: "store",
      header: t("adminDashboard.colStore"),
      render: (row) => (
        <div className="space-y-1">
          <div className="font-semibold text-[var(--navy-900)]">
            {row.name[lang]}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {row.ownerName} · {row.city[lang]} · {row.perEquipmentFeePercent}%/eq
          </div>
          <div>
            <span
              className={
                row.status === "active"
                  ? "inline-block text-[11px] font-semibold text-[var(--emerald-700)]"
                  : "inline-block text-[11px] font-medium text-[var(--text-muted)]"
              }
            >
              {row.status === "active"
                ? t("adminDashboard.liveOnFrontBadge")
                : t("adminDashboard.hiddenFromFrontBadge")}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "permit",
      header: t("adminDashboard.colPermit"),
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-medium text-[var(--navy-900)] tabular-nums">
            {row.licenseNumber}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {row.issuingAuthority[lang]}
          </div>
        </div>
      ),
    },
    {
      key: "rental",
      header: t("adminDashboard.colRental"),
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            status={row.rentalPaid ? "paid" : "pending"}
            label={
              row.rentalPaid
                ? t("adminDashboard.rentalPaidBadge")
                : t("adminDashboard.rentalUnpaidBadge")
            }
          />
          {!row.rentalPaid ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                verifyStoreSubscription(row.id);
                toast.success(t("adminDashboard.rentalVerifiedToast"));
              }}
            >
              {t("adminDashboard.markRentalPaid")}
            </Button>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: t("adminDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.licenseStatus} />,
    },
    {
      key: "actions",
      header: t("adminDashboard.colActions"),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => openDecisionModal(row, "approved")}
          >
            {t("adminDashboard.actionApprove")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openDecisionModal(row, "additional_docs")}
          >
            {t("adminDashboard.actionRequestDocs")}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() =>
              openDecisionModal(
                row,
                row.licenseStatus === "approved" ? "revoked" : "rejected"
              )
            }
          >
            {row.licenseStatus === "approved"
              ? t("adminDashboard.actionRevoke")
              : t("adminDashboard.actionReject")}
          </Button>
        </div>
      ),
    },
  ];

  const sortedByExpiry = useMemo(
    () =>
      [...stores].sort(
        (a, b) =>
          new Date(a.licenseExpiryUtc).getTime() -
          new Date(b.licenseExpiryUtc).getTime()
      ),
    [stores]
  );

  const expiryColumns: DataTableColumn<OrganizerStore>[] = [
    {
      key: "store",
      header: t("adminDashboard.colStore"),
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)]">
          {row.name[lang]}
        </span>
      ),
    },
    {
      key: "permit",
      header: t("adminDashboard.colPermit"),
      render: (row) => <span className="tabular-nums">{row.licenseNumber}</span>,
    },
    {
      key: "expiry",
      header: t("adminDashboard.colExpiry"),
      render: (row) => {
        const d = daysUntil(row.licenseExpiryUtc, serverNowMs);
        return (
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span>{formatDateOnly(row.licenseExpiryUtc, lang)}</span>
            {d <= 0 ? (
              <StatusBadge status="expired" />
            ) : d <= 30 ? (
              <StatusBadge status="expiring_soon" label={`${d}d`} />
            ) : null}
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("adminDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  // Platform Owner (Admin) sees Declared prize value, Ticket sales progress, closing time, TikTok link, and direct front-page link
  const campaignColumns: DataTableColumn<Campaign>[] = [
    {
      key: "campaign",
      header: t("customerDashboard.colCampaign"),
      render: (row) => {
        const catObj = categories.find((c) => c.id === row.category);
        return (
          <div className="flex items-start gap-3">
            <img
              src={row.customImageUrl || `${row.imageBase}-480.webp`}
              alt={row.title[lang]}
              className="h-12 w-16 shrink-0 rounded-[6px] border border-[var(--border)] object-cover"
            />
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold text-[var(--navy-900)]">
                {row.title[lang]}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {catObj ? catObj.label[lang] : row.category} · {row.organizerName[lang]}
              </div>
              {row.tiktokUrl ? (
                <a
                  href={row.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--info-700)] hover:underline"
                >
                  <Video className="h-3 w-3" aria-hidden="true" />
                  <span>{t("adminDashboard.tiktokLinkedBadge")}</span>
                </a>
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      key: "prize",
      header: t("card.prizeValue"),
      align: "right",
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)] tabular-nums">
          {formatETB(row.prizeValueEtb)}
        </span>
      ),
    },
    {
      key: "progress",
      header: t("adminDashboard.colTicketProgress"),
      render: (row) => (
        <div className="min-w-[180px]">
          <ProgressBar
            confirmed={row.confirmedTickets}
            reserved={row.reservedTickets}
            total={row.totalTickets}
            tone={row.ownership === "platform" ? "gold" : "emerald"}
          />
        </div>
      ),
    },
    {
      key: "closes",
      header: t("adminDashboard.colClosesAt"),
      render: (row) => (
        <span className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
          {formatDateTime(row.endsAtUtc, lang)}
        </span>
      ),
    },
    {
      key: "status",
      header: t("customerDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: t("adminDashboard.colActions"),
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openEditCampaignModal(row)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("adminDashboard.editCampaignBtn")}</span>
          </Button>

          {row.status === "under_review" || row.status === "rejected" ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                reviewCampaignStatus(row.id, "active");
                toast.success(t("adminDashboard.campaignUpdatedToast"));
              }}
            >
              {t("adminDashboard.approveCampaign")}
            </Button>
          ) : row.status === "active" ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                reviewCampaignStatus(row.id, "closed");
                toast.success(t("adminDashboard.campaignUpdatedToast"));
              }}
            >
              {t("adminDashboard.closeCampaign")}
            </Button>
          ) : null}

          {row.status === "active" || row.status === "closed" ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate({ name: "campaign", campaignId: row.id })}
              className="border border-[var(--border)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("adminDashboard.openCampaignFrontBtn")}</span>
            </Button>
          ) : null}

          {row.status !== "rejected" && row.status !== "completed" ? (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                reviewCampaignStatus(row.id, "rejected");
                toast.success(t("adminDashboard.campaignUpdatedToast"));
              }}
            >
              {t("adminDashboard.rejectCampaign")}
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const revenueColumns: DataTableColumn<(typeof revenueSummary.storeBreakdown)[number]>[] = [
    {
      key: "store",
      header: t("adminDashboard.colStore"),
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--navy-900)]">
            {row.store.name[lang]}
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            {row.store.rentalPlanName}
          </div>
        </div>
      ),
    },
    {
      key: "monthly",
      header: t("adminDashboard.colMonthlyPlan"),
      align: "right",
      render: (row) => (
        <span className="font-medium text-[var(--navy-900)] tabular-nums">
          {formatETB(row.store.rentalAmountEtb)}
        </span>
      ),
    },
    {
      key: "rate",
      header: t("adminDashboard.colEquipmentRate"),
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-medium">
          {row.store.perEquipmentFeePercent}%
        </span>
      ),
    },
    {
      key: "gross",
      header: t("adminDashboard.colGrossSales"),
      align: "right",
      render: (row) => (
        <span className="tabular-nums">
          {formatETB(row.grossSales)}
        </span>
      ),
    },
    {
      key: "earned",
      header: t("adminDashboard.colEquipmentFeesEarned"),
      align: "right",
      render: (row) => (
        <span className="font-bold text-[var(--emerald-700)] tabular-nums">
          {formatETB(row.equipmentFeesEarned)}
        </span>
      ),
    },
  ];

  const drawColumns: DataTableColumn<DrawResultRecord>[] = [
    {
      key: "campaign",
      header: t("results.colCampaign"),
      render: (row) => (
        <div className="flex items-center gap-3">
          <img
            src={row.prizeImage}
            alt={row.campaignTitle[lang]}
            className="h-11 w-14 shrink-0 rounded-[6px] border border-[var(--border)] object-cover"
          />
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold text-[var(--navy-900)]">
              {row.campaignTitle[lang]}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {row.organizerName[lang]}
              {row.winnerName ? ` · ${row.winnerName}` : ""}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "tiktok",
      header: t("adminDashboard.tiktokLinkLabel"),
      render: (row) => {
        const draftVal =
          drawTiktokDrafts[row.id] !== undefined
            ? drawTiktokDrafts[row.id]
            : row.tiktokUrl || "";
        return (
          <div className="flex min-w-[240px] items-center gap-1.5">
            <input
              type="url"
              value={draftVal}
              onChange={(e) =>
                setDrawTiktokDrafts((prev) => ({
                  ...prev,
                  [row.id]: e.target.value,
                }))
              }
              placeholder={t("adminDashboard.addTiktokPlaceholder")}
              className="min-h-[36px] w-full rounded-[6px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                updateDrawTiktokLink(row.id, draftVal);
                toast.success(t("adminDashboard.campaignUpdatedToast"));
              }}
            >
              {t("adminDashboard.saveChangesBtn")}
            </Button>
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("results.colStatus"),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "action",
      header: t("adminDashboard.colActions"),
      render: (row) =>
        row.status === "awaiting_draw" ? (
          <Button
            variant="accent"
            size="sm"
            onClick={() => openAuthorizeModal(row)}
          >
            {t("adminDashboard.authorizeDrawBtn")}
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--navy-900)] tabular-nums">
              {row.winningTicketCode}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate({ name: "results" })}
              className="border border-[var(--border)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("adminDashboard.viewResultsBtn")}</span>
            </Button>
          </div>
        ),
    },
  ];

  const auditColumns: DataTableColumn<LicenseReviewAuditItem>[] = [
    {
      key: "store",
      header: t("adminDashboard.colStore"),
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)]">
          {row.storeName}
        </span>
      ),
    },
    {
      key: "action",
      header: t("adminDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.action} />,
    },
    {
      key: "reason",
      header: t("adminDashboard.reasonLabel"),
      render: (row) => <span className="text-xs text-[var(--text)]">{row.reason}</span>,
    },
    {
      key: "reviewer",
      header: t("customerDashboard.colDate"),
      render: (row) => (
        <div className="text-xs text-[var(--text-muted)] tabular-nums">
          <div>{row.reviewer}</div>
          <div>{formatDateTime(row.timestampUtc, lang)}</div>
        </div>
      ),
    },
  ];

  return (
    <div className="bg-[var(--bg-subtle)] py-8 sm:py-10 min-h-[calc(100vh-64px)]">
      <div className="container-marketplace space-y-6">
        {/* Top Admin Header + Direct Front-Page Shortcuts */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[var(--navy-900)] sm:text-[30px]">
              {t("adminDashboard.title")}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {t("adminDashboard.subtitle")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate({ name: "home" })}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("adminDashboard.viewMarketplaceBtn")}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate({ name: "results" })}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("adminDashboard.viewResultsBtn")}</span>
            </Button>
            <Button variant="primary" onClick={() => setNewCampaignOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t("adminDashboard.newPlatformCampaignBtn")}</span>
            </Button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: t("adminDashboard.kpiPendingLicenses"), val: String(pendingLicenseCount) },
            { label: t("adminDashboard.kpiLiveCampaigns"), val: String(liveCampaignsCount) },
            { label: t("adminDashboard.kpiPendingDraws"), val: String(pendingDrawsCount) },
            {
              label: t("adminDashboard.kpiPlatformRevenue"),
              val: formatETB(revenueSummary.totalPlatformEarned),
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm"
            >
              <div className="text-xs font-medium text-[var(--text-muted)]">
                {kpi.label}
              </div>
              <div className="mt-1 text-xl font-bold text-[var(--navy-900)] sm:text-2xl tabular-nums">
                {kpi.val}
              </div>
            </div>
          ))}
        </div>

        {/* Global Lottery Title Control (Dink Lottery or any custom name) */}
        <form
          onSubmit={handleSavePlatformTitle}
          className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm space-y-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--gold-100)] text-[var(--gold-700)]">
                <Type className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-[var(--navy-900)]">
                  {t("adminDashboard.lotteryTitleCardLabel")}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {t("adminDashboard.lotteryTitleHint")}
                </p>
              </div>
            </div>
            {(platformTitle.en !== "Dink Lottery" || platformTitle.am !== "ድንቅ ሎተሪ") ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleResetPlatformTitle}
                className="shrink-0 self-start sm:self-center"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("adminDashboard.resetDinkTitleBtn")}</span>
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="admin-lottery-title-en"
                className="block text-xs font-medium text-[var(--navy-900)]"
              >
                {t("adminDashboard.lotteryTitleEnLabel")}
              </label>
              <input
                id="admin-lottery-title-en"
                type="text"
                required
                value={brandTitleEn}
                onChange={(e) => setBrandTitleEn(e.target.value)}
                placeholder="Dink Lottery"
                className="min-h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-sm font-medium text-[var(--navy-900)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
              />
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label
                htmlFor="admin-lottery-title-am"
                className="block text-xs font-medium text-[var(--navy-900)]"
              >
                {t("adminDashboard.lotteryTitleAmLabel")}
              </label>
              <input
                id="admin-lottery-title-am"
                type="text"
                value={brandTitleAm}
                onChange={(e) => setBrandTitleAm(e.target.value)}
                placeholder="ድንቅ ሎተሪ"
                className="min-h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-sm font-medium text-[var(--navy-900)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
              />
            </div>
            <div className="sm:col-span-3">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!brandTitleEn.trim()}
                className="w-full min-h-[40px]"
              >
                <span>{t("adminDashboard.saveLotteryTitleBtn")}</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Global Public Organizers Visibility Control (ON / OFF) */}
        <div className="flex flex-col gap-4 rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={
                organizersFeatureEnabled
                  ? "mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--emerald-100)] text-[var(--emerald-700)]"
                  : "mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
              }
            >
              {organizersFeatureEnabled ? (
                <Eye className="h-5 w-5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[var(--navy-900)]">
                {t("adminDashboard.organizersVisibilityLabel")}
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {organizersFeatureEnabled
                  ? t("adminDashboard.organizersOnHint")
                  : t("adminDashboard.organizersOffHint").replace(/Dink Lottery|ድንቅ ሎተሪ/g, platformTitle[lang])}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label={t("adminDashboard.organizersVisibilityLabel")}
            className="inline-flex shrink-0 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              aria-pressed={organizersFeatureEnabled}
              onClick={() => {
                if (!organizersFeatureEnabled) {
                  setOrganizersFeatureEnabled(true);
                  toast.success(t("adminDashboard.organizersOnHint"));
                }
              }}
              className={
                organizersFeatureEnabled
                  ? "min-h-[38px] rounded-[7px] bg-[var(--emerald-600)] px-3.5 text-xs font-semibold text-white shadow-sm cursor-pointer transition-colors"
                  : "min-h-[38px] rounded-[7px] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--navy-900)] cursor-pointer transition-colors"
              }
            >
              {t("adminDashboard.organizersOnLabel")}
            </button>
            <button
              type="button"
              aria-pressed={!organizersFeatureEnabled}
              onClick={() => {
                if (organizersFeatureEnabled) {
                  setOrganizersFeatureEnabled(false);
                  toast.info(t("adminDashboard.organizersOffHint"));
                }
              }}
              className={
                !organizersFeatureEnabled
                  ? "min-h-[38px] rounded-[7px] bg-[var(--navy-900)] px-3.5 text-xs font-semibold text-white shadow-sm cursor-pointer transition-colors"
                  : "min-h-[38px] rounded-[7px] px-3.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--navy-900)] cursor-pointer transition-colors"
              }
            >
              {t("adminDashboard.organizersOffLabel")}
            </button>
          </div>
        </div>

        {/* Organized 4-Tab Workspace */}
        <Tabs defaultValue="organizers">
          <TabsList aria-label={t("adminDashboard.title")}>
            <TabsTrigger value="organizers">
              {t("adminDashboard.tabOrganizers")}
            </TabsTrigger>
            <TabsTrigger value="campaigns">
              {t("adminDashboard.tabCampaignQueue")}
            </TabsTrigger>
            <TabsTrigger value="draws">
              {t("adminDashboard.tabDrawsResults")}
            </TabsTrigger>
            <TabsTrigger value="revenue">
              {t("adminDashboard.tabRevenueAudit")}
            </TabsTrigger>
          </TabsList>

          {/* 1. Organizers, License Approvals & Expiry Schedule */}
          <TabsContent value="organizers" className="space-y-6">
            <div className="flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-white px-4 py-3 text-xs font-medium text-[var(--navy-900)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--emerald-600)]" aria-hidden="true" />
              <span>{t("adminDashboard.activationGateNote")}</span>
            </div>

            <DataTable
              columns={licenseColumns}
              rows={stores}
              rowKey={(r) => r.id}
              caption={t("adminDashboard.tabOrganizers")}
            />

            <div className="space-y-3">
              <h2 className="text-base font-bold text-[var(--navy-900)]">
                {t("adminDashboard.expirySectionTitle")}
              </h2>
              <DataTable
                columns={expiryColumns}
                rows={sortedByExpiry}
                rowKey={(r) => r.id}
                caption={t("adminDashboard.expirySectionTitle")}
              />
            </div>
          </TabsContent>

          {/* 2. Campaigns, Categories & Direct Connection to Front Marketplace */}
          <TabsContent value="campaigns" className="space-y-5">
            {/* Admin Category Manager (Synced directly to Front Marketplace Dropdown) */}
            <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[var(--navy-900)]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[var(--navy-900)]">
                    {t("adminDashboard.categoriesCardTitle")}
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {t("adminDashboard.categoriesCardHint")}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--navy-900)]"
                  >
                    {cat.label[lang]}
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleAddCategory}
                className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-5 space-y-1">
                  <label
                    htmlFor="admin-cat-en"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.categoryNameEnLabel")}
                  </label>
                  <input
                    id="admin-cat-en"
                    type="text"
                    value={newCatEn}
                    onChange={(e) => setNewCatEn(e.target.value)}
                    placeholder="e.g. Agricultural Machinery"
                    className="min-h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label
                    htmlFor="admin-cat-am"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.categoryNameAmLabel")}
                  </label>
                  <input
                    id="admin-cat-am"
                    type="text"
                    value={newCatAm}
                    onChange={(e) => setNewCatAm(e.target.value)}
                    placeholder="ለምሳሌ የግብርና ማሽነሪ"
                    className="min-h-[40px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!newCatEn.trim()}
                    className="w-full min-h-[40px]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("adminDashboard.addCategoryBtn")}</span>
                  </Button>
                </div>
              </form>
            </div>

            <div className="flex flex-col gap-2 rounded-[8px] border border-[var(--border)] bg-white px-4 py-3 text-xs text-[var(--navy-900)] sm:flex-row sm:items-center sm:justify-between">
              <span>{t("adminDashboard.campaignsFrontHint")}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate({ name: "home" })}
                className="shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("adminDashboard.viewMarketplaceBtn")}</span>
              </Button>
            </div>

            <DataTable
              columns={campaignColumns}
              rows={campaigns}
              rowKey={(r) => r.id}
              caption={t("adminDashboard.tabCampaignQueue")}
            />
          </TabsContent>

          {/* 3. Draw Authorizations, Add Winner/Result & Direct Connection to Public Results Page */}
          <TabsContent value="draws" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-[8px] border border-[var(--border)] bg-white px-4 py-3 text-xs text-[var(--navy-900)] sm:flex-row sm:items-center sm:justify-between">
              <span>{t("adminDashboard.drawsFrontHint")}</span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate({ name: "results" })}
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("adminDashboard.viewResultsBtn")}</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openAddResultModal}
                >
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("adminDashboard.addResultBtn")}</span>
                </Button>
              </div>
            </div>

            <DataTable
              columns={drawColumns}
              rows={drawResults}
              rowKey={(r) => r.id}
              caption={t("adminDashboard.tabDrawsResults")}
            />
          </TabsContent>

          {/* 4. Revenue, Per-Equipment Fees & Audit Trail */}
          <TabsContent value="revenue" className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
                <div className="text-xs text-[var(--text-muted)]">
                  {t("adminDashboard.totalGrossRevenue")}
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--navy-900)] tabular-nums">
                  {formatETB(revenueSummary.totalGrossSales)}
                </div>
              </div>
              <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
                <div className="text-xs text-[var(--text-muted)]">
                  {t("adminDashboard.totalMonthlySubs")}
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--navy-900)] tabular-nums">
                  {formatETB(revenueSummary.totalMonthlySubs)}
                </div>
              </div>
              <div className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm">
                <div className="text-xs text-[var(--text-muted)]">
                  {t("adminDashboard.totalEquipmentFees")}
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--emerald-700)] tabular-nums">
                  {formatETB(revenueSummary.totalEquipmentFees)}
                </div>
              </div>
            </div>

            <DataTable
              columns={revenueColumns}
              rows={revenueSummary.storeBreakdown}
              rowKey={(r) => r.store.id}
              caption={t("adminDashboard.tabRevenueAudit")}
            />

            <div className="space-y-3">
              <h2 className="text-base font-bold text-[var(--navy-900)]">
                {t("adminDashboard.auditSectionTitle")}
              </h2>
              <DataTable
                columns={auditColumns}
                rows={auditLog}
                rowKey={(r) => r.id}
                caption={t("adminDashboard.auditSectionTitle")}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* License Review Decision Modal */}
      <Dialog
        open={Boolean(pendingDecision)}
        onOpenChange={(open) => {
          if (!open) setPendingDecision(null);
        }}
      >
        <DialogContent closeLabel={t("storeDashboard.cancel")}>
          {pendingDecision ? (
            <form onSubmit={submitDecision} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t("adminDashboard.reviewModalTitle")}</DialogTitle>
                <DialogDescription>
                  {pendingDecision.store.name[lang]} ·{" "}
                  {pendingDecision.store.licenseNumber}
                </DialogDescription>
              </DialogHeader>

              <StatusBadge status={pendingDecision.decision} />

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-decision-reason"
                  className="block text-sm font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.reasonLabel")}
                </label>
                <textarea
                  id="admin-decision-reason"
                  rows={4}
                  value={reasonText}
                  onChange={(e) => {
                    setReasonText(e.target.value);
                    if (e.target.value.trim()) setReasonError("");
                  }}
                  placeholder={t("adminDashboard.reasonPlaceholder")}
                  className="w-full rounded-[8px] border border-[var(--border)] bg-white p-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
                {reasonError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-sm font-medium text-[var(--danger-600)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{reasonError}</span>
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="secondary"
                  onClick={() => setPendingDecision(null)}
                >
                  {t("storeDashboard.cancel")}
                </Button>
                <Button
                  type="submit"
                  variant={
                    pendingDecision.decision === "rejected" ||
                    pendingDecision.decision === "revoked"
                      ? "destructive"
                      : "primary"
                  }
                >
                  {t("adminDashboard.confirmDecision")}
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Launch New Platform Draw Modal */}
      <Dialog open={newCampaignOpen} onOpenChange={setNewCampaignOpen}>
        <DialogContent closeLabel={t("storeDashboard.cancel")} className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t("adminDashboard.newPlatformModalTitle").replace(/Dink Lottery|ድንቅ ሎተሪ/g, platformTitle[lang])}
            </DialogTitle>
            <DialogDescription>{platformTitle[lang]}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePlatformCampaign} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-title-en"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleEn")}
                </label>
                <input
                  id="admin-cmp-title-en"
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="2026 Toyota Corolla Hybrid Sedan"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-title-am"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleAm")}
                </label>
                <input
                  id="admin-cmp-title-am"
                  value={titleAm}
                  onChange={(e) => setTitleAm(e.target.value)}
                  placeholder="2026 ቶዮታ ኮሮላ ሃይብሪድ"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-category"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.campaignCategoryLabel")}
                </label>
                <select
                  id="admin-cmp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label[lang]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-close-time"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.closingTimeLabel")}
                </label>
                <div className="relative">
                  <Calendar
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-cmp-close-time"
                    type="datetime-local"
                    required
                    value={closingLocal}
                    onChange={(e) => setClosingLocal(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-white pl-9 pr-3 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>
            </div>

            {/* Equipment / Prize Image Upload + Preset Fallback */}
            <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--navy-900)]">
                  {t("adminDashboard.uploadImageLabel")}
                </span>
                {uploadedImageUrl ? (
                  <button
                    type="button"
                    onClick={() => setUploadedImageUrl("")}
                    className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                  >
                    {t("adminDashboard.clearImageBtn")}
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <img
                  src={uploadedImageUrl || `${imageBase}-480.webp`}
                  alt="Prize preview"
                  className="h-20 w-32 shrink-0 rounded-[8px] border border-[var(--border)] bg-white object-cover"
                />
                <div className="flex-1 space-y-2">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {uploadedImageUrl
                        ? t("adminDashboard.changeImageBtn")
                        : t("adminDashboard.uploadImageBtn")}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], setUploadedImageUrl)
                      }
                    />
                  </label>
                  {!uploadedImageUrl ? (
                    <div className="space-y-1">
                      <label
                        htmlFor="admin-cmp-image"
                        className="block text-[11px] text-[var(--text-muted)]"
                      >
                        {t("adminDashboard.presetImageLabel")}
                      </label>
                      <select
                        id="admin-cmp-image"
                        value={imageBase}
                        onChange={(e) => setImageBase(e.target.value)}
                        className="min-h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                      >
                        <option value="/images/byd-ev">BYD Electric SUV</option>
                        <option value="/images/suzuki-sedan">Silver Sedan</option>
                        <option value="/images/bajaj-boxer">Bajaj Boxer Motorcycle</option>
                        <option value="/images/addis-apartment">Apartment Residence</option>
                        <option value="/images/solar-pump">Solar Irrigation Pump</option>
                        <option value="/images/coffee-espresso">Espresso Machine</option>
                        <option value="/images/diesel-generator">25 kVA Silent Generator</option>
                        <option value="/images/macbook-studio">MacBook Pro Studio</option>
                      </select>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-prize"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignPrizeValue")}
                </label>
                <input
                  id="admin-cmp-prize"
                  type="number"
                  min={1000}
                  value={prizeValue}
                  onChange={(e) => setPrizeValue(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-price"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTicketPrice")}
                </label>
                <input
                  id="admin-cmp-price"
                  type="number"
                  min={10}
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-cmp-total"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.maxTicketsLabel")}
                </label>
                <input
                  id="admin-cmp-total"
                  type="number"
                  min={10}
                  value={totalTickets}
                  onChange={(e) => setTotalTickets(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-cmp-tiktok"
                className="block text-xs font-medium text-[var(--navy-900)]"
              >
                {t("adminDashboard.tiktokLinkLabel")}
              </label>
              <div className="relative">
                <Video
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="admin-cmp-tiktok"
                  type="url"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder={t("adminDashboard.tiktokLinkPlaceholder")}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setNewCampaignOpen(false)}>
                {t("storeDashboard.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                {t("adminDashboard.publishPlatformBtn")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Existing Campaign Settings Modal (Tickets Cap, Closing Time, Uploaded Image, TikTok Link) */}
      <Dialog
        open={Boolean(editingCampaign)}
        onOpenChange={(open) => {
          if (!open) setEditingCampaign(null);
        }}
      >
        <DialogContent closeLabel={t("storeDashboard.cancel")} className="max-w-lg">
          {editingCampaign ? (
            <form onSubmit={handleSaveCampaignEdits} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t("adminDashboard.editModalTitle")}</DialogTitle>
                <DialogDescription>{editingCampaign.title[lang]}</DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-cmp-title-en"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.campaignTitleEn")}
                  </label>
                  <input
                    id="edit-cmp-title-en"
                    type="text"
                    required
                    value={editTitleEn}
                    onChange={(e) => setEditTitleEn(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-cmp-title-am"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.campaignTitleAm")}
                  </label>
                  <input
                    id="edit-cmp-title-am"
                    type="text"
                    value={editTitleAm}
                    onChange={(e) => setEditTitleAm(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-cmp-tickets"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.maxTicketsLabel")}
                  </label>
                  <input
                    id="edit-cmp-tickets"
                    type="number"
                    min={Math.max(10, editingCampaign.confirmedTickets)}
                    value={editTotalTickets}
                    onChange={(e) => setEditTotalTickets(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-cmp-close"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.closingTimeLabel")}
                  </label>
                  <input
                    id="edit-cmp-close"
                    type="datetime-local"
                    value={editClosingLocal}
                    onChange={(e) => setEditClosingLocal(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--navy-900)]">
                    {t("adminDashboard.uploadImageLabel")}
                  </span>
                  {editUploadedImageUrl ? (
                    <button
                      type="button"
                      onClick={() => setEditUploadedImageUrl("")}
                      className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                    >
                      {t("adminDashboard.clearImageBtn")}
                    </button>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src={editUploadedImageUrl || `${editingCampaign.imageBase}-480.webp`}
                    alt={editingCampaign.title[lang]}
                    className="h-16 w-24 shrink-0 rounded-[6px] border border-[var(--border)] bg-white object-cover"
                  />
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("adminDashboard.changeImageBtn")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], setEditUploadedImageUrl)
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-cmp-tiktok"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.tiktokLinkLabel")}
                </label>
                <div className="relative">
                  <Video
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="edit-cmp-tiktok"
                    type="url"
                    value={editTiktokUrl}
                    onChange={(e) => setEditTiktokUrl(e.target.value)}
                    placeholder={t("adminDashboard.tiktokLinkPlaceholder")}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setEditingCampaign(null)}>
                  {t("storeDashboard.cancel")}
                </Button>
                <Button type="submit" variant="primary">
                  {t("adminDashboard.saveChangesBtn")}
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Admin Add Winner / Result Modal (Directly published to public Results page) */}
      <Dialog open={addResultOpen} onOpenChange={setAddResultOpen}>
        <DialogContent
          closeLabel={t("storeDashboard.cancel")}
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{t("adminDashboard.addResultModalTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminDashboard.drawsFrontHint")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePublishAdminResult} className="space-y-4 pt-2">
            {/* Optional Existing Campaign Prefill */}
            <div className="space-y-1.5">
              <label
                htmlFor="admin-res-campaign"
                className="block text-xs font-medium text-[var(--navy-900)]"
              >
                {t("adminDashboard.prefillCampaignLabel")}
              </label>
              <select
                id="admin-res-campaign"
                value={resLinkedCampaignId}
                onChange={(e) => handlePrefillResultCampaign(e.target.value)}
                className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
              >
                <option value="">{t("adminDashboard.customDrawOption")}</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title[lang]} ({c.organizerName[lang]})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-title-en"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleEn")}
                </label>
                <input
                  id="admin-res-title-en"
                  required
                  value={resTitleEn}
                  onChange={(e) => setResTitleEn(e.target.value)}
                  placeholder="2026 BYD Dolphin Electric SUV"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-title-am"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleAm")}
                </label>
                <input
                  id="admin-res-title-am"
                  value={resTitleAm}
                  onChange={(e) => setResTitleAm(e.target.value)}
                  placeholder="2026 ቢዋይዲ ዶልፊን ኤሌክትሪክ SUV"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-organizer"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.organizerSelectLabel")}
                </label>
                <select
                  id="admin-res-organizer"
                  value={resOrganizerKey}
                  onChange={(e) => setResOrganizerKey(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                >
                  <option value="platform">
                    {platformTitle.en} / {platformTitle.am}
                  </option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name[lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-draw-date"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.drawDateTimeLabel")}
                </label>
                <input
                  id="admin-res-draw-date"
                  type="datetime-local"
                  required
                  value={resDrawLocal}
                  onChange={(e) => setResDrawLocal(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            {/* Prize Photo Upload or Preset */}
            <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--navy-900)]">
                  {t("adminDashboard.prizePhotoLabel")}
                </span>
                {resPrizeUploaded ? (
                  <button
                    type="button"
                    onClick={() => setResPrizeUploaded("")}
                    className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                  >
                    {t("adminDashboard.clearImageBtn")}
                  </button>
                ) : null}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <img
                  src={resPrizeUploaded || resPrizeImage}
                  alt="Prize preview"
                  className="h-16 w-24 shrink-0 rounded-[8px] border border-[var(--border)] bg-white object-cover"
                />
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("adminDashboard.uploadImageBtn")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], setResPrizeUploaded)
                      }
                    />
                  </label>
                  {!resPrizeUploaded ? (
                    <select
                      aria-label={t("adminDashboard.prizePhotoLabel")}
                      value={resPrizeImage}
                      onChange={(e) => setResPrizeImage(e.target.value)}
                      className="min-h-[38px] flex-1 rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                    >
                      <option value="/images/byd-ev.webp">BYD Electric SUV</option>
                      <option value="/images/suzuki-sedan.webp">Silver Sedan</option>
                      <option value="/images/bajaj-boxer.webp">Bajaj Boxer Motorcycle</option>
                      <option value="/images/addis-apartment.webp">Apartment Residence</option>
                      <option value="/images/solar-pump.webp">Solar Irrigation Pump</option>
                      <option value="/images/coffee-espresso.webp">Espresso Machine</option>
                      <option value="/images/diesel-generator.webp">25 kVA Silent Generator</option>
                      <option value="/images/macbook-studio.webp">MacBook Pro Studio</option>
                    </select>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Winner Identity & Photo */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-winner-name"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winnerNameLabel")}
                </label>
                <input
                  id="admin-res-winner-name"
                  required
                  value={resWinnerName}
                  onChange={(e) => setResWinnerName(e.target.value)}
                  placeholder="Abebe Bikila"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-winner-phone"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winnerPhoneLabel")}
                </label>
                <input
                  id="admin-res-winner-phone"
                  required
                  value={resWinnerPhone}
                  onChange={(e) => setResWinnerPhone(e.target.value)}
                  placeholder="+251 911 456 789"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="admin-res-winner-email"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winnerEmailLabel")}
                </label>
                <input
                  id="admin-res-winner-email"
                  type="email"
                  value={resWinnerEmail}
                  onChange={(e) => setResWinnerEmail(e.target.value)}
                  placeholder={t("adminDashboard.winnerEmailPlaceholder")}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-code"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winningTicketCodeLabel")}
                </label>
                <input
                  id="admin-res-code"
                  required
                  value={resWinningCode}
                  onChange={(e) => setResWinningCode(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-city-en"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winnerCityLabel")} (EN)
                </label>
                <input
                  id="admin-res-city-en"
                  value={resWinnerCityEn}
                  onChange={(e) => setResWinnerCityEn(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-city-am"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.winnerCityLabel")} (AM)
                </label>
                <input
                  id="admin-res-city-am"
                  value={resWinnerCityAm}
                  onChange={(e) => setResWinnerCityAm(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            {/* Winner Portrait Upload */}
            <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--navy-900)]">
                  {t("adminDashboard.winnerPhotoLabel")}
                </span>
                {resWinnerUploaded ? (
                  <button
                    type="button"
                    onClick={() => setResWinnerUploaded("")}
                    className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                  >
                    {t("adminDashboard.clearImageBtn")}
                  </button>
                ) : null}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <img
                  src={resWinnerUploaded || resWinnerPhoto}
                  alt="Winner preview"
                  className="h-14 w-14 shrink-0 rounded-full border-2 border-[var(--emerald-600)] bg-white object-cover"
                />
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("adminDashboard.uploadImageBtn")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], setResWinnerUploaded)
                      }
                    />
                  </label>
                  {!resWinnerUploaded ? (
                    <select
                      aria-label={t("adminDashboard.winnerPhotoLabel")}
                      value={resWinnerPhoto}
                      onChange={(e) => setResWinnerPhoto(e.target.value)}
                      className="min-h-[38px] flex-1 rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                    >
                      <option value="/images/winner-dawit.webp">Winner Portrait 1</option>
                      <option value="/images/winner-mekdes.webp">Winner Portrait 2</option>
                      <option value="/images/organizer-dawit.webp">Portrait 3</option>
                      <option value="/images/organizer-tigist.webp">Portrait 4</option>
                    </select>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-handover-en"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.handoverSummaryLabel")} (EN)
                </label>
                <textarea
                  id="admin-res-handover-en"
                  rows={2}
                  value={resHandoverEn}
                  onChange={(e) => setResHandoverEn(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--border)] p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-res-handover-am"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.handoverSummaryLabel")} (AM)
                </label>
                <textarea
                  id="admin-res-handover-am"
                  rows={2}
                  value={resHandoverAm}
                  onChange={(e) => setResHandoverAm(e.target.value)}
                  className="w-full rounded-[8px] border border-[var(--border)] p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-res-tiktok"
                className="block text-xs font-medium text-[var(--navy-900)]"
              >
                {t("adminDashboard.tiktokLinkLabel")}
              </label>
              <div className="relative">
                <Video
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="admin-res-tiktok"
                  type="url"
                  value={resTiktokUrl}
                  onChange={(e) => setResTiktokUrl(e.target.value)}
                  placeholder={t("adminDashboard.tiktokLinkPlaceholder")}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setAddResultOpen(false)}>
                {t("storeDashboard.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>{t("adminDashboard.addResultBtn")}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Authorize Pending Draw & Publish Winner Modal */}
      <Dialog
        open={Boolean(authorizingDraw)}
        onOpenChange={(open) => {
          if (!open) setAuthorizingDraw(null);
        }}
      >
        <DialogContent
          closeLabel={t("storeDashboard.cancel")}
          className="max-w-lg max-h-[90vh] overflow-y-auto"
        >
          {authorizingDraw ? (
            <form onSubmit={handleConfirmAuthorizeDraw} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{t("adminDashboard.authorizeResultModalTitle")}</DialogTitle>
                <DialogDescription>
                  {authorizingDraw.campaignTitle[lang]} · {authorizingDraw.organizerName[lang]}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-winner-name"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winnerNameLabel")}
                  </label>
                  <input
                    id="auth-winner-name"
                    required
                    value={authWinnerName}
                    onChange={(e) => setAuthWinnerName(e.target.value)}
                    placeholder="Yohannes Tadesse"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-winner-phone"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winnerPhoneLabel")}
                  </label>
                  <input
                    id="auth-winner-phone"
                    required
                    value={authWinnerPhone}
                    onChange={(e) => setAuthWinnerPhone(e.target.value)}
                    placeholder="+251 911 234 567"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="auth-winner-email"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winnerEmailLabel")}
                  </label>
                  <input
                    id="auth-winner-email"
                    type="email"
                    value={authWinnerEmail}
                    onChange={(e) => setAuthWinnerEmail(e.target.value)}
                    placeholder={t("adminDashboard.winnerEmailPlaceholder")}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-winning-code"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winningTicketCodeLabel")}
                  </label>
                  <input
                    id="auth-winning-code"
                    required
                    value={authWinningCode}
                    onChange={(e) => setAuthWinningCode(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-city-en"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winnerCityLabel")} (EN)
                  </label>
                  <input
                    id="auth-city-en"
                    value={authWinnerCityEn}
                    onChange={(e) => setAuthWinnerCityEn(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-city-am"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.winnerCityLabel")} (AM)
                  </label>
                  <input
                    id="auth-city-am"
                    value={authWinnerCityAm}
                    onChange={(e) => setAuthWinnerCityAm(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--navy-900)]">
                    {t("adminDashboard.winnerPhotoLabel")}
                  </span>
                  {authWinnerUploaded ? (
                    <button
                      type="button"
                      onClick={() => setAuthWinnerUploaded("")}
                      className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                    >
                      {t("adminDashboard.clearImageBtn")}
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src={authWinnerUploaded || authWinnerPhoto}
                    alt="Winner preview"
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-[var(--emerald-600)] bg-white object-cover"
                  />
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("adminDashboard.uploadImageBtn")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) =>
                        handleImageUpload(e.target.files?.[0], setAuthWinnerUploaded)
                      }
                    />
                  </label>
                  {!authWinnerUploaded ? (
                    <select
                      aria-label={t("adminDashboard.winnerPhotoLabel")}
                      value={authWinnerPhoto}
                      onChange={(e) => setAuthWinnerPhoto(e.target.value)}
                      className="min-h-[38px] flex-1 rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                    >
                      <option value="/images/winner-dawit.webp">Winner Portrait 1</option>
                      <option value="/images/winner-mekdes.webp">Winner Portrait 2</option>
                      <option value="/images/organizer-dawit.webp">Portrait 3</option>
                      <option value="/images/organizer-tigist.webp">Portrait 4</option>
                    </select>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-tiktok"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.tiktokLinkLabel")}
                </label>
                <input
                  id="auth-tiktok"
                  type="url"
                  value={authTiktokUrl}
                  onChange={(e) => setAuthTiktokUrl(e.target.value)}
                  placeholder={t("adminDashboard.tiktokLinkPlaceholder")}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setAuthorizingDraw(null)}>
                  {t("storeDashboard.cancel")}
                </Button>
                <Button type="submit" variant="accent">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>{t("adminDashboard.authorizeDrawBtn")}</span>
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};
