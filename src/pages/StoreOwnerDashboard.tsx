import React, { useState } from "react";
import {
  AlertCircle,
  Calendar,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  Video,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { FileUpload } from "../components/FileUpload";
import {
  LicenseStatusBanner,
  type BannerMode,
} from "../components/LicenseStatusBanner";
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
import { cn, formatDateOnly, formatDateTime, formatETB } from "../lib/utils";
import type {
  Campaign,
  CampaignCategory,
  CustomerOrder,
  LanguageCode,
} from "../types/lottery";

export const StoreOwnerDashboard: React.FC = () => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const {
    stores,
    campaigns,
    categories,
    orders,
    session,
    organizersFeatureEnabled,
    serverNowMs,
    navigate,
    submitStoreCampaign,
    updateCampaignSettings,
    updateStoreProfile,
    replaceStoreDocument,
  } = useAppState();

  const store =
    stores.find((s) => s.id === (session.storeId || "store-abyssinia")) ||
    stores[0];

  const toLocalDateTimeInput = (msOrIso: number | string) => {
    const d = new Date(msOrIso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [bannerPreview, setBannerPreview] = useState<BannerMode | "live">("live");
  const [activeTab, setActiveTab] = useState("overview");
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);

  // Storefront Banner & Social Media Announcement editor state
  const [coverBanner, setCoverBanner] = useState(
    store.coverPhoto || "/images/organizer-hero.webp"
  );
  const [uploadedBannerUrl, setUploadedBannerUrl] = useState("");
  const [socialTiktok, setSocialTiktok] = useState(store.socialLinks?.tiktok || "");
  const [socialTelegram, setSocialTelegram] = useState(store.socialLinks?.telegram || "");
  const [socialInstagram, setSocialInstagram] = useState(store.socialLinks?.instagram || "");
  const [socialWebsite, setSocialWebsite] = useState(store.socialLinks?.website || "");

  // New lottery equipment campaign state (matches Admin capabilities)
  const [titleEn, setTitleEn] = useState("");
  const [titleAm, setTitleAm] = useState("");
  const [category, setCategory] = useState<CampaignCategory>("vehicles");
  const [imageBase, setImageBase] = useState("/images/byd-ev");
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  const [prizeValue, setPrizeValue] = useState("350000");
  const [ticketPrice, setTicketPrice] = useState("200");
  const [totalTickets, setTotalTickets] = useState("2500");
  const [closingLocal, setClosingLocal] = useState(() =>
    toLocalDateTimeInput(Date.now() + 14 * 86400 * 1000)
  );
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [formError, setFormError] = useState("");

  // Edit existing store campaign settings modal state
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [editTitleEn, setEditTitleEn] = useState("");
  const [editTitleAm, setEditTitleAm] = useState("");
  const [editTotalTickets, setEditTotalTickets] = useState("");
  const [editClosingLocal, setEditClosingLocal] = useState("");
  const [editTiktokUrl, setEditTiktokUrl] = useState("");
  const [editUploadedImageUrl, setEditUploadedImageUrl] = useState("");

  const effectiveRestricted =
    bannerPreview === "restricted" ||
    bannerPreview === "pending_approval" ||
    (bannerPreview === "live" && store.status !== "active");

  const storeCampaigns = campaigns.filter((c) => c.storeId === store.id);
  const storeOrders = orders.filter((o) =>
    storeCampaigns.some((c) => c.id === o.campaignId)
  );

  const feeRate = store.perEquipmentFeePercent || 5;
  const grossReceipts = storeCampaigns.reduce(
    (sum, c) => sum + c.confirmedTickets * c.ticketPriceEtb,
    0
  );
  const gatewayFees = Math.round(grossReceipts * 0.025);
  const platformFees = Math.round(grossReceipts * (feeRate / 100));
  const netHeld = Math.max(0, grossReceipts - gatewayFees - platformFees);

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

  const handleSaveStorefrontBanner = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreProfile({
      storeId: store.id,
      coverPhoto: uploadedBannerUrl || coverBanner,
      socialLinks: {
        tiktok: socialTiktok,
        telegram: socialTelegram,
        instagram: socialInstagram,
        website: socialWebsite,
      },
    });
    toast.success(t("storeDashboard.bannerSavedToast"));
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

  // Store owner sees equipment image, category, closing time, prize value, TikTok badge, and ticket progress
  const campaignColumns: DataTableColumn<Campaign>[] = [
    {
      key: "title",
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
              <div className="text-xs text-[var(--text-muted)] tabular-nums">
                {catObj ? catObj.label[lang] : row.category} ·{" "}
                {t("card.prizeValue")}: {formatETB(row.prizeValueEtb)} ·{" "}
                {formatETB(row.ticketPriceEtb)}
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
      key: "progress",
      header: t("adminDashboard.colTicketProgress"),
      render: (row) => (
        <div className="min-w-[180px]">
          <ProgressBar
            confirmed={row.confirmedTickets}
            reserved={row.reservedTickets}
            total={row.totalTickets}
            tone="emerald"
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
      key: "gross",
      header: t("storeDashboard.grossReceipts"),
      align: "right",
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)] tabular-nums">
          {formatETB(row.confirmedTickets * row.ticketPriceEtb)}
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
        <Button
          variant="secondary"
          size="sm"
          onClick={() => openEditCampaignModal(row)}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("adminDashboard.editCampaignBtn")}</span>
        </Button>
      ),
    },
  ];

  const orderColumns: DataTableColumn<CustomerOrder>[] = [
    {
      key: "ref",
      header: t("customerDashboard.colOrderRef"),
      render: (row) => (
        <span className="font-semibold text-[var(--navy-900)] tabular-nums">
          {row.orderReference}
        </span>
      ),
    },
    {
      key: "campaign",
      header: t("customerDashboard.colCampaign"),
      render: (row) => <span>{row.campaignTitle[lang]}</span>,
    },
    {
      key: "qty",
      header: t("customerDashboard.colQty"),
      align: "right",
      render: (row) => <span className="tabular-nums">{row.ticketCount}</span>,
    },
    {
      key: "amount",
      header: t("customerDashboard.colAmount"),
      align: "right",
      render: (row) => (
        <span className="font-semibold tabular-nums">{formatETB(row.totalEtb)}</span>
      ),
    },
    {
      key: "status",
      header: t("customerDashboard.colStatus"),
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "date",
      header: t("customerDashboard.colDate"),
      render: (row) => (
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {formatDateTime(row.createdAtUtc, lang)}
        </span>
      ),
    },
  ];

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || Number(ticketPrice) <= 0 || Number(totalTickets) <= 0) {
      setFormError(t("adminDashboard.reasonRequiredError"));
      return;
    }
    setFormError("");
    submitStoreCampaign({
      storeId: store.id,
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
    setCampaignModalOpen(false);
    setTitleEn("");
    setTitleAm("");
    setUploadedImageUrl("");
    setTiktokUrl("");
    toast.success(t("status.under_review"));
  };

  return (
    <div className="bg-[var(--bg-subtle)] py-8 sm:py-10 min-h-[calc(100vh-64px)]">
      <div className="container-marketplace space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[var(--navy-900)] sm:text-[30px]">
              {t("storeDashboard.title")}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {store.name[lang]} · {t("storeDashboard.subtitle")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {organizersFeatureEnabled ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate({ name: "organizer", storeId: store.id })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("storeDashboard.viewPublicStoreBtn")}</span>
              </Button>
            ) : null}
            <Button
              variant="primary"
              disabled={effectiveRestricted}
              onClick={() => setCampaignModalOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t("storeDashboard.createCampaignBtn")}</span>
            </Button>
          </div>
        </div>

        <LicenseStatusBanner
          store={store}
          modeOverride={bannerPreview === "live" ? undefined : bannerPreview}
          serverNowMs={serverNowMs}
          onActionClick={() => setActiveTab("overview")}
        />

        <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[var(--border)] bg-white p-3">
          <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">
            {t("storeDashboard.previewStateLabel")}:
          </span>
          {(
            [
              { id: "valid", label: t("storeDashboard.stateValid") },
              { id: "expiring", label: t("storeDashboard.stateExpiring") },
              { id: "restricted", label: t("storeDashboard.stateRestricted") },
              { id: "pending_approval", label: t("storeDashboard.statePending") },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setBannerPreview(opt.id)}
              aria-pressed={bannerPreview === opt.id}
              className={cn(
                "min-h-[36px] rounded-[8px] px-3 text-xs font-medium transition-colors cursor-pointer",
                bannerPreview === opt.id
                  ? "bg-[var(--navy-900)] text-white"
                  : "bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--border)]/60"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {effectiveRestricted ? (
          <p className="text-xs font-medium text-[var(--danger-700)]">
            {t("storeDashboard.createCampaignBlocked")}
          </p>
        ) : null}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList aria-label={t("storeDashboard.title")}>
            <TabsTrigger value="overview">
              {t("storeDashboard.tabOverview")}
            </TabsTrigger>
            <TabsTrigger value="campaigns">
              {t("storeDashboard.tabCampaigns")}
            </TabsTrigger>
            <TabsTrigger value="orders">
              {t("storeDashboard.tabOrders")}
            </TabsTrigger>
            <TabsTrigger value="finance">
              {t("storeDashboard.tabFinance")}
            </TabsTrigger>
            <TabsTrigger value="subscription">
              {t("storeDashboard.tabSubscription")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Storefront Banner & Social Announcement Links Editor */}
            <form
              onSubmit={handleSaveStorefrontBanner}
              className="rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-[var(--navy-900)]">
                    {t("storeDashboard.bannerCardTitle")}
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    {t("storeDashboard.bannerCardHint")}
                  </p>
                </div>
                {organizersFeatureEnabled ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate({ name: "organizer", storeId: store.id })}
                    className="shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("storeDashboard.viewPublicStoreBtn")}</span>
                  </Button>
                ) : null}
              </div>

              {/* Banner Preview */}
              <div className="relative h-40 w-full overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--navy-950)] sm:h-48">
                <img
                  src={uploadedBannerUrl || coverBanner}
                  alt={t("storeDashboard.bannerPreviewAlt")}
                  className="h-full w-full object-cover object-center"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[var(--navy-950)]/85 via-[var(--navy-900)]/35 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold text-white">{store.name[lang]}</p>
                    <p className="text-xs text-white/80">{store.city[lang]}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--navy-900)] hover:bg-white">
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{t("storeDashboard.uploadBannerBtn")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], setUploadedBannerUrl)
                    }
                  />
                </label>

                {uploadedBannerUrl ? (
                  <button
                    type="button"
                    onClick={() => setUploadedBannerUrl("")}
                    className="text-xs font-medium text-[var(--danger-600)] hover:underline cursor-pointer"
                  >
                    {t("adminDashboard.clearImageBtn")}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="store-preset-banner"
                      className="text-xs text-[var(--text-muted)]"
                    >
                      {t("storeDashboard.presetBannerLabel")}:
                    </label>
                    <select
                      id="store-preset-banner"
                      value={coverBanner}
                      onChange={(e) => setCoverBanner(e.target.value)}
                      className="min-h-[40px] rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                    >
                      <option value="/images/organizer-hero.webp">Showroom Banner</option>
                      <option value="/images/byd-ev.webp">Electric SUV Showroom</option>
                      <option value="/images/addis-apartment.webp">Residential Tower</option>
                      <option value="/images/solar-pump.webp">Solar & Agri Hub</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="store-social-tiktok"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.tiktokUrlLabel")}
                  </label>
                  <input
                    id="store-social-tiktok"
                    type="url"
                    value={socialTiktok}
                    onChange={(e) => setSocialTiktok(e.target.value)}
                    placeholder="https://www.tiktok.com/@yourstore"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="store-social-telegram"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.telegramUrlLabel")}
                  </label>
                  <input
                    id="store-social-telegram"
                    type="url"
                    value={socialTelegram}
                    onChange={(e) => setSocialTelegram(e.target.value)}
                    placeholder="https://t.me/yourstore"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="store-social-instagram"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.instagramUrlLabel")}
                  </label>
                  <input
                    id="store-social-instagram"
                    type="url"
                    value={socialInstagram}
                    onChange={(e) => setSocialInstagram(e.target.value)}
                    placeholder="https://instagram.com/yourstore"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="store-social-website"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.websiteUrlLabel")}
                  </label>
                  <input
                    id="store-social-website"
                    type="url"
                    value={socialWebsite}
                    onChange={(e) => setSocialWebsite(e.target.value)}
                    placeholder="https://yourstore.et"
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm">
                  {t("storeDashboard.saveBannerBtn")}
                </Button>
              </div>
            </form>

            <div className="rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-[var(--navy-900)]">
                  {t("storeDashboard.documentsHeading")}
                </h2>
                <p className="text-sm text-[var(--text-muted)]">
                  {t("storeDashboard.documentsSubheading")}
                </p>
              </div>
              <FileUpload
                documents={store.documents}
                serverNowMs={serverNowMs}
                onFileSelected={(docId, file) => {
                  const targetId = docId || store.documents[0]?.id;
                  if (targetId) {
                    replaceStoreDocument(
                      store.id,
                      targetId,
                      file.name,
                      Math.max(15, Math.round(file.size / 1024))
                    );
                    toast.success(`${file.name} — ${t("status.under_review")}`);
                  }
                }}
              />
            </div>
          </TabsContent>

          <TabsContent value="campaigns">
            <DataTable
              columns={campaignColumns}
              rows={storeCampaigns}
              rowKey={(r) => r.id}
              caption={t("storeDashboard.tabCampaigns")}
            />
          </TabsContent>

          <TabsContent value="orders">
            <DataTable
              columns={orderColumns}
              rows={storeOrders}
              rowKey={(r) => r.id}
              caption={t("storeDashboard.tabOrders")}
            />
          </TabsContent>

          <TabsContent value="finance" className="space-y-4">
            <div className="rounded-[12px] border border-[var(--warning-600)]/30 bg-[var(--warning-100)]/60 p-4 text-sm text-[var(--text)]">
              {t("storeDashboard.financeDisclaimer", { rate: feeRate })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: t("storeDashboard.grossReceipts"), val: grossReceipts },
                { label: t("storeDashboard.gatewayFees"), val: gatewayFees },
                {
                  label: t("storeDashboard.platformFees", { rate: feeRate }),
                  val: platformFees,
                },
                { label: t("storeDashboard.netLedger"), val: netHeld },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-[12px] border border-[var(--border)] bg-white p-4 shadow-sm"
                >
                  <div className="text-xs text-[var(--text-muted)]">{card.label}</div>
                  <div className="mt-1 text-xl font-bold text-[var(--navy-900)] tabular-nums">
                    {formatETB(card.val)}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="subscription">
            <div className="rounded-[12px] border border-[var(--border)] bg-white p-6 shadow-sm grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t("storeDashboard.planTitle")}
                </div>
                <div className="mt-1 text-base font-bold text-[var(--navy-900)]">
                  {store.rentalPlanName}
                </div>
                <div className="text-sm text-[var(--text-muted)] tabular-nums">
                  {formatETB(store.rentalAmountEtb)} / mo
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t("storeDashboard.equipmentFeeLabel")}
                </div>
                <div className="mt-1 text-base font-bold text-[var(--navy-900)] tabular-nums">
                  {t("storeDashboard.equipmentFeeValue", { rate: feeRate })}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t("storeDashboard.planStatus")}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <StatusBadge status={store.rentalPaid ? "paid" : "pending"} />
                  {store.agreedToPlatformFees ? (
                    <StatusBadge
                      status="verified"
                      label={t("storeDashboard.feeAgreementActive")}
                    />
                  ) : null}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">
                  {t("storeDashboard.nextRenewal")}
                </div>
                <div className="mt-1 text-base font-semibold text-[var(--navy-900)] tabular-nums">
                  {formatDateOnly(store.rentalRenewalUtc, lang)}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Lottery Equipment Modal (Full parity with Admin equipment creation) */}
      <Dialog open={campaignModalOpen} onOpenChange={setCampaignModalOpen}>
        <DialogContent
          closeLabel={t("storeDashboard.cancel")}
          className="max-w-xl max-h-[90vh] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{t("storeDashboard.modalCampaignTitle")}</DialogTitle>
            <DialogDescription>
              {store.name[lang]} · {store.licenseNumber}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCampaign} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="cmp-title-en"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleEn")}
                </label>
                <input
                  id="cmp-title-en"
                  type="text"
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="2026 Toyota Corolla Hybrid"
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cmp-title-am"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTitleAm")}
                </label>
                <input
                  id="cmp-title-am"
                  type="text"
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
                  htmlFor="store-cmp-category"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("adminDashboard.campaignCategoryLabel")}
                </label>
                <select
                  id="store-cmp-category"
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
                  htmlFor="store-cmp-close"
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
                    id="store-cmp-close"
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
                        htmlFor="store-cmp-image"
                        className="block text-[11px] text-[var(--text-muted)]"
                      >
                        {t("adminDashboard.presetImageLabel")}
                      </label>
                      <select
                        id="store-cmp-image"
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
                  htmlFor="cmp-prize"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignPrizeValue")}
                </label>
                <input
                  id="cmp-prize"
                  type="number"
                  min={1000}
                  value={prizeValue}
                  onChange={(e) => setPrizeValue(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="cmp-price"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTicketPrice")}
                </label>
                <input
                  id="cmp-price"
                  type="number"
                  min={10}
                  value={ticketPrice}
                  onChange={(e) => setTicketPrice(e.target.value)}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="cmp-total"
                  className="block text-xs font-medium text-[var(--navy-900)]"
                >
                  {t("storeDashboard.campaignTotalTickets")}
                </label>
                <input
                  id="cmp-total"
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
                htmlFor="store-cmp-tiktok"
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
                  id="store-cmp-tiktok"
                  type="url"
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder={t("adminDashboard.tiktokLinkPlaceholder")}
                  className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                />
              </div>
            </div>

            {formError ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-sm font-medium text-[var(--danger-600)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setCampaignModalOpen(false)}
              >
                {t("storeDashboard.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                {t("storeDashboard.submitForReview")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Store Owner Edit Draw Settings Modal */}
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
                    htmlFor="store-edit-title-en"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.campaignTitleEn")}
                  </label>
                  <input
                    id="store-edit-title-en"
                    type="text"
                    required
                    value={editTitleEn}
                    onChange={(e) => setEditTitleEn(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="store-edit-title-am"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("storeDashboard.campaignTitleAm")}
                  </label>
                  <input
                    id="store-edit-title-am"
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
                    htmlFor="store-edit-tickets"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.maxTicketsLabel")}
                  </label>
                  <input
                    id="store-edit-tickets"
                    type="number"
                    min={Math.max(10, editingCampaign.confirmedTickets)}
                    value={editTotalTickets}
                    onChange={(e) => setEditTotalTickets(e.target.value)}
                    className="min-h-[42px] w-full rounded-[8px] border border-[var(--border)] px-3 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="store-edit-close"
                    className="block text-xs font-medium text-[var(--navy-900)]"
                  >
                    {t("adminDashboard.closingTimeLabel")}
                  </label>
                  <input
                    id="store-edit-close"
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
                  htmlFor="store-edit-tiktok"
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
                    id="store-edit-tiktok"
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
    </div>
  );
};
