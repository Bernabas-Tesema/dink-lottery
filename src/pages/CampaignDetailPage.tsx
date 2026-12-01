import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Video,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Countdown } from "../components/Countdown";
import { ProgressBar } from "../components/ProgressBar";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/Tabs";
import { useAppState } from "../context/AppStateContext";
import { cn, formatDateTime, formatETB, formatTicketNumber } from "../lib/utils";
import type { LanguageCode } from "../types/lottery";

interface CampaignDetailPageProps {
  campaignId: string;
}

export const CampaignDetailPage: React.FC<CampaignDetailPageProps> = ({
  campaignId,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const {
    campaigns,
    drawResults,
    stores,
    organizersFeatureEnabled,
    serverNowMs,
    session,
    navigate,
    setPendingCheckout,
  } = useAppState();

  const campaign =
    campaigns.find((c) => c.id === campaignId) || campaigns[0];
  const store = campaign.storeId
    ? stores.find((s) => s.id === campaign.storeId)
    : undefined;

  const TICKETS_PER_PAGE = 100;
  const totalTickets = Math.max(1, campaign.totalTickets);
  const totalPages = Math.max(1, Math.ceil(totalTickets / TICKETS_PER_PAGE));

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [allocationMode, setAllocationMode] = useState<"auto" | "manual">("auto");
  const [quantity, setQuantity] = useState(2);
  const [pickedNumbers, setPickedNumbers] = useState<number[]>([]);
  const [boardPage, setBoardPage] = useState(0);
  const [jumpInput, setJumpInput] = useState("");
  const [highlightedNum, setHighlightedNum] = useState<number | null>(null);

  useEffect(() => {
    setBoardPage(0);
    setPickedNumbers([]);
    setJumpInput("");
    setHighlightedNum(null);
  }, [campaign.id]);

  useEffect(() => {
    if (boardPage >= totalPages) {
      setBoardPage(Math.max(0, totalPages - 1));
    }
  }, [boardPage, totalPages]);

  // Only platform owner (admin) or the owning store_owner may see declared prize value & ticket progress
  const canViewInternalMetrics =
    session.role === "admin" ||
    (session.role === "store_owner" && session.storeId === campaign.storeId);

  const isTimeClosed = new Date(campaign.endsAtUtc).getTime() <= serverNowMs;
  const isCampaignClosed =
    campaign.status === "closed" ||
    campaign.status === "completed" ||
    isTimeClosed;
  const isLicenseBlocked =
    !isCampaignClosed &&
    (campaign.organizerLicenseStatus === "expired" ||
      campaign.organizerLicenseStatus === "revoked");
  const isSalesUnavailable = isCampaignClosed || isLicenseBlocked;
  const matchingDrawResult = useMemo(
    () => drawResults.find((r) => r.campaignId === campaign.id),
    [drawResults, campaign.id]
  );

  const remainingTickets = Math.max(1, totalTickets - campaign.confirmedTickets);
  const maxAutoQuantity = Math.min(10, remainingTickets);

  const pageRanges = useMemo(() => {
    return Array.from({ length: totalPages }, (_, pageIdx) => {
      const start = pageIdx * TICKETS_PER_PAGE + 1;
      const end = Math.min(totalTickets, (pageIdx + 1) * TICKETS_PER_PAGE);
      return {
        pageIdx,
        start,
        end,
        label: `${formatTicketNumber(start)} – ${formatTicketNumber(end)}`,
      };
    });
  }, [totalPages, totalTickets]);

  const boardNumbers = useMemo(() => {
    const taken = new Set(campaign.takenNumbers);
    const start = boardPage * TICKETS_PER_PAGE + 1;
    const end = Math.min(totalTickets, (boardPage + 1) * TICKETS_PER_PAGE);
    const items: { num: number; taken: boolean }[] = [];
    for (let num = start; num <= end; num += 1) {
      items.push({ num, taken: taken.has(num) });
    }
    return items;
  }, [campaign.takenNumbers, boardPage, totalTickets]);

  const handleJumpInputChange = (raw: string) => {
    setJumpInput(raw);
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setHighlightedNum(null);
      return;
    }
    const parsed = Number.parseInt(digits, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > totalTickets) {
      setHighlightedNum(null);
      return;
    }
    setBoardPage(Math.floor((parsed - 1) / TICKETS_PER_PAGE));
    setHighlightedNum(parsed);
  };

  const effectiveCount =
    allocationMode === "manual" ? pickedNumbers.length : quantity;
  const totalPayableEtb = effectiveCount * campaign.ticketPriceEtb;

  const toggleNumber = (num: number) => {
    setPickedNumbers((prev) => {
      if (prev.includes(num)) return prev.filter((n) => n !== num);
      if (prev.length >= 10) return prev;
      return [...prev, num].sort((a, b) => a - b);
    });
  };

  const handleBuyTickets = () => {
    if (isSalesUnavailable || effectiveCount <= 0) return;
    const intent = {
      campaignId: campaign.id,
      ticketNumbers: allocationMode === "manual" ? pickedNumbers : [],
      quantity: effectiveCount,
    };

    if (!session.isAuthenticated) {
      setPendingCheckout(intent);
      navigate({ name: "auth", returnTo: `checkout:${campaign.id}` });
      return;
    }
    navigate({
      name: "checkout",
      campaignId: campaign.id,
      ticketNumbers: intent.ticketNumbers,
      quantity: intent.quantity,
    });
  };

  const galleryItems = campaign.customImageUrl
    ? [
        {
          src: campaign.customImageUrl,
          caption: campaign.galleryCaptions[0]?.[lang] || campaign.title[lang],
        },
      ]
    : [
        {
          src: `${campaign.imageBase}.webp`,
          caption: campaign.galleryCaptions[0]?.[lang] || campaign.title[lang],
        },
        {
          src: `${campaign.imageBase}-480.webp`,
          caption:
            campaign.galleryCaptions[1]?.[lang] || campaign.organizerName[lang],
        },
      ];

  return (
    <div className="bg-[var(--bg-subtle)] pb-24 md:pb-12">
      <div className="container-marketplace py-6 sm:py-8 space-y-6">
        <button
          type="button"
          onClick={() => navigate({ name: "home" })}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--navy-900)] hover:underline cursor-pointer rounded-[8px] px-1"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("campaignDetail.backToMarketplace")}</span>
        </button>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Real photography gallery + Tabs */}
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-white shadow-sm">
              <div className="aspect-[16/10] w-full bg-[var(--navy-900)]">
                <img
                  src={galleryItems[selectedImageIdx].src}
                  alt={galleryItems[selectedImageIdx].caption}
                  className="h-full w-full object-cover"
                />
              </div>

              {galleryItems.length > 1 ? (
                <div className="flex items-center gap-3 border-t border-[var(--border)] bg-white p-3">
                  {galleryItems.map((item, idx) => (
                    <button
                      key={item.src + idx}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      aria-label={item.caption}
                      aria-pressed={selectedImageIdx === idx}
                      className={cn(
                        "h-14 w-24 overflow-hidden rounded-[8px] border-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                        selectedImageIdx === idx
                          ? "border-[var(--navy-900)]"
                          : "border-[var(--border)] opacity-75 hover:opacity-100"
                      )}
                    >
                      <img
                        src={item.src}
                        alt={item.caption}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm">
              <Tabs defaultValue="description">
                <TabsList aria-label={campaign.title[lang]}>
                  <TabsTrigger value="description">
                    {t("campaignDetail.tabDescription")}
                  </TabsTrigger>
                  <TabsTrigger value="rules">
                    {t("campaignDetail.tabRules")}
                  </TabsTrigger>
                  <TabsTrigger value="organizer">
                    {t("campaignDetail.tabOrganizer")}
                  </TabsTrigger>
                  <TabsTrigger value="draw">
                    {t("campaignDetail.tabDraw")}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="description" className="space-y-4">
                  <p className="text-base text-[var(--text)] leading-relaxed">
                    {campaign.prizeDescription[lang]}
                  </p>
                  <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--navy-700)]" aria-hidden="true" />
                    <span>
                      {t("campaignDetail.locationLabel")}: {campaign.location[lang]}
                    </span>
                  </div>
                </TabsContent>

                <TabsContent value="rules" className="space-y-3">
                  <p className="text-sm text-[var(--text)] leading-relaxed">
                    {campaign.eligibilityRules[lang]}
                  </p>
                  <p className="text-sm font-medium text-[var(--navy-900)]">
                    {t("campaignDetail.eligibleTicketsOnly")}
                  </p>
                </TabsContent>

                <TabsContent value="organizer" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {t("campaignDetail.organizerLabel")}
                      </p>
                      <p className="text-base font-semibold text-[var(--navy-900)]">
                        {campaign.organizerName[lang]}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        status={
                          isCampaignClosed
                            ? "closed"
                            : isLicenseBlocked
                              ? "expired"
                              : "licenseVerified"
                        }
                        label={
                          isCampaignClosed
                            ? t("status.closed")
                            : isLicenseBlocked
                              ? t("status.expired")
                              : t("status.licenseVerified")
                        }
                      />
                      {organizersFeatureEnabled ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            navigate({
                              name: "organizer",
                              storeId: campaign.storeId || "platform",
                            })
                          }
                        >
                          {t("organizerProfile.viewOrganizerProfile")}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <dl className="grid grid-cols-1 gap-3 rounded-[8px] bg-[var(--bg-subtle)] p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-[var(--text-muted)]">
                        {t("campaignDetail.licenseNumber", {
                          number: campaign.organizerLicenseNumber,
                        })}
                      </dt>
                      <dd className="mt-0.5 font-semibold text-[var(--navy-900)] tabular-nums">
                        {campaign.organizerLicenseNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--text-muted)]">
                        {t("campaignDetail.issuingAuthority")}
                      </dt>
                      <dd className="mt-0.5 font-medium text-[var(--text)]">
                        {store?.issuingAuthority[lang] ||
                          "National Lottery Administration (Ethiopia)"}
                      </dd>
                    </div>
                    {store ? (
                      <div>
                        <dt className="text-xs text-[var(--text-muted)]">
                          {t("campaignDetail.validUntil")}
                        </dt>
                        <dd className="mt-0.5 font-medium text-[var(--text)] tabular-nums">
                          {formatDateTime(store.licenseExpiryUtc, lang)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </TabsContent>

                <TabsContent value="draw" className="space-y-3">
                  <p className="text-sm text-[var(--text)] leading-relaxed">
                    {campaign.drawRules[lang]}
                  </p>
                  <div className="rounded-[8px] bg-[var(--bg-subtle)] p-4 text-sm space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        {t("campaignDetail.drawScheduled")}
                      </span>
                      <span className="font-semibold text-[var(--navy-900)] tabular-nums">
                        {formatDateTime(campaign.drawDateUtc, lang)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t("campaignDetail.drawAlgorithm")}
                    </p>
                    {campaign.tiktokUrl && /^https?:\/\//i.test(campaign.tiktokUrl) ? (
                      <div className="pt-2 border-t border-[var(--border)]">
                        <a
                          href={campaign.tiktokUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-[var(--navy-900)]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Video className="h-4 w-4 text-[var(--navy-900)]" aria-hidden="true" />
                          <span>{t("campaignDetail.watchTiktok")}</span>
                          <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        </a>
                      </div>
                    ) : null}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </div>

          {/* Right: Contiguous Purchase & Licensing Module */}
          <div className="space-y-4 rounded-[12px] border border-[var(--border)] bg-white p-5 shadow-sm lg:sticky lg:top-20 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {organizersFeatureEnabled ? (
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      name: "organizer",
                      storeId: campaign.storeId || "platform",
                    })
                  }
                  className="text-xs font-semibold text-[var(--navy-700)] hover:underline cursor-pointer"
                >
                  {campaign.organizerName[lang]}
                </button>
              ) : (
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {campaign.organizerName[lang]}
                </span>
              )}
              <StatusBadge
                status={
                  isCampaignClosed
                    ? "closed"
                    : isLicenseBlocked
                      ? "expired"
                      : "licenseVerified"
                }
                label={
                  isCampaignClosed
                    ? t("status.closed")
                    : isLicenseBlocked
                      ? t("status.expired")
                      : t("status.licenseVerified")
                }
              />
            </div>

            <h1 className="text-2xl font-bold leading-snug text-[var(--navy-900)]">
              {campaign.title[lang]}
            </h1>

            {isCampaignClosed ? (
              <div className="space-y-3 rounded-[10px] border border-[var(--navy-900)]/15 bg-[var(--bg-subtle)] p-4">
                <div className="flex items-start gap-2.5">
                  <Award className="mt-0.5 h-5 w-5 shrink-0 text-[var(--gold-700)]" aria-hidden="true" />
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[var(--navy-900)]">
                      {t("campaignDetail.closedResultTitle")}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {t("campaignDetail.closedResultBody")}
                    </p>
                  </div>
                </div>
                {matchingDrawResult && matchingDrawResult.status === "completed" ? (
                  <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--emerald-600)]/25 bg-white px-3 py-2 text-xs">
                    <span className="text-[var(--text-muted)]">
                      {t("campaignDetail.winningTicketLabel")}
                    </span>
                    <span className="font-bold text-[var(--emerald-700)] tabular-nums">
                      {matchingDrawResult.winningTicketCode}
                      {matchingDrawResult.winnerName
                        ? ` · ${matchingDrawResult.winnerName}`
                        : ""}
                    </span>
                  </div>
                ) : null}
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate({ name: "results" })}
                  className="w-full"
                >
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>{t("card.seeResult")}</span>
                </Button>
              </div>
            ) : isLicenseBlocked ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[8px] border border-[var(--danger-600)]/30 bg-[var(--danger-100)]/65 p-3.5 text-sm text-[var(--danger-700)]"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {t("campaignDetail.licenseBlockedNotice", {
                    status: t("status.expired"),
                  })}
                </span>
              </div>
            ) : null}

            {/* Customers only see ticket price; Owner & Store Owner see declared prize value + ticket progress */}
            {canViewInternalMetrics ? (
              <>
                <div className="grid grid-cols-2 gap-3 rounded-[8px] bg-[var(--bg-subtle)] p-4">
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {t("campaignDetail.prizeValueLabel")}
                    </div>
                    <div className="mt-1 text-lg font-bold text-[var(--navy-900)] tabular-nums">
                      {formatETB(campaign.prizeValueEtb)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[var(--text-muted)]">
                      {t("campaignDetail.ticketPriceLabel")}
                    </div>
                    <div className="mt-1 text-lg font-bold text-[var(--navy-900)] tabular-nums">
                      {formatETB(campaign.ticketPriceEtb)}
                    </div>
                  </div>
                </div>

                <ProgressBar
                  confirmed={campaign.confirmedTickets}
                  reserved={campaign.reservedTickets}
                  total={campaign.totalTickets}
                  showReservedNote
                  tone={campaign.ownership === "platform" ? "gold" : "emerald"}
                />
              </>
            ) : (
              <div className="flex items-center justify-between rounded-[8px] bg-[var(--bg-subtle)] p-4">
                <span className="text-sm font-medium text-[var(--text-muted)]">
                  {t("campaignDetail.ticketPriceLabel")}
                </span>
                <span className="text-xl font-bold text-[var(--navy-900)] tabular-nums">
                  {formatETB(campaign.ticketPriceEtb)}
                </span>
              </div>
            )}

            <Countdown targetUtc={campaign.endsAtUtc} serverNowMs={serverNowMs} />

            {campaign.tiktokUrl && /^https?:\/\//i.test(campaign.tiktokUrl) ? (
              <a
                href={campaign.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--navy-900)] transition-colors hover:border-[var(--navy-500)] hover:bg-white"
              >
                <span className="inline-flex items-center gap-2">
                  <Video className="h-4 w-4 text-[var(--navy-900)]" aria-hidden="true" />
                  <span>{t("campaignDetail.watchTiktok")}</span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </a>
            ) : null}

            {/* Ticket Selection Controls */}
            {!isSalesUnavailable ? (
              <div className="space-y-4 border-t border-[var(--border)] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--navy-900)]">
                    {t("campaignDetail.selectTicketsTitle")}
                  </span>
                </div>

                {campaign.allowManualNumberPick ? (
                  <div className="grid grid-cols-2 gap-1.5 rounded-[8px] bg-[var(--bg-subtle)] p-1">
                    <button
                      type="button"
                      onClick={() => setAllocationMode("auto")}
                      className={cn(
                        "min-h-[40px] rounded-[6px] px-3 text-xs font-semibold transition-colors cursor-pointer",
                        allocationMode === "auto"
                          ? "bg-white text-[var(--navy-900)] shadow-sm"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {t("campaignDetail.modeAuto")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllocationMode("manual")}
                      className={cn(
                        "min-h-[40px] rounded-[6px] px-3 text-xs font-semibold transition-colors cursor-pointer",
                        allocationMode === "manual"
                          ? "bg-white text-[var(--navy-900)] shadow-sm"
                          : "text-[var(--text-muted)]"
                      )}
                    >
                      {t("campaignDetail.modeManual")}
                    </button>
                  </div>
                ) : null}

                {allocationMode === "auto" ? (
                  <div className="flex items-center justify-between rounded-[8px] border border-[var(--border)] px-3 py-2">
                    <span className="text-sm font-medium text-[var(--text)]">
                      {t("campaignDetail.quantityLabel")}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label="Decrease ticket quantity"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="min-w-[44px]"
                      >
                        -
                      </Button>
                      <span className="w-8 text-center text-base font-bold text-[var(--navy-900)] tabular-nums">
                        {quantity}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label="Increase ticket quantity"
                        onClick={() => setQuantity((q) => Math.min(maxAutoQuantity, q + 1))}
                        className="min-w-[44px]"
                      >
                        +
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="text-[var(--text-muted)] tabular-nums">
                        {t("campaignDetail.manualHint", {
                          max: 10,
                          selected: pickedNumbers.length,
                        })}
                      </p>
                      <span className="font-semibold text-[var(--navy-700)] tabular-nums">
                        {t("campaignDetail.totalTicketsPool", {
                          max: formatTicketNumber(totalTickets),
                        })}
                      </span>
                    </div>

                    {/* Range pagination & Jump-to-ticket controls */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <div className="flex items-center gap-1 sm:col-span-7">
                        <button
                          type="button"
                          disabled={boardPage <= 0}
                          onClick={() => setBoardPage((p) => Math.max(0, p - 1))}
                          aria-label="Previous ticket range"
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-white text-[var(--navy-900)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <select
                          aria-label={t("campaignDetail.ticketRangeLabel")}
                          value={boardPage}
                          onChange={(e) => setBoardPage(Number(e.target.value))}
                          className="min-h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-white px-2.5 text-xs font-semibold text-[var(--navy-900)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                        >
                          {pageRanges.map((range) => (
                            <option key={range.pageIdx} value={range.pageIdx}>
                              {range.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={boardPage >= totalPages - 1}
                          onClick={() =>
                            setBoardPage((p) => Math.min(totalPages - 1, p + 1))
                          }
                          aria-label="Next ticket range"
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-white text-[var(--navy-900)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="relative sm:col-span-5">
                        <Search
                          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={jumpInput}
                          onChange={(e) => handleJumpInputChange(e.target.value)}
                          placeholder={t("campaignDetail.jumpToTicketPlaceholder")}
                          className="min-h-[38px] w-full rounded-[8px] border border-[var(--border)] bg-white pl-8 pr-2.5 text-xs text-[var(--navy-900)] tabular-nums placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gold-500)]"
                        />
                      </div>
                    </div>

                    {/* Paginated 100-ticket DN-XXX grid */}
                    <div className="max-h-64 overflow-y-auto rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-2">
                      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                        {boardNumbers.map(({ num, taken }) => {
                          const selected = pickedNumbers.includes(num);
                          const isHighlighted = highlightedNum === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              disabled={taken}
                              onClick={() => toggleNumber(num)}
                              aria-pressed={selected}
                              className={cn(
                                "min-h-[38px] rounded-[8px] border px-1 text-[11px] font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
                                taken
                                  ? "cursor-not-allowed border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-muted)]/50 line-through"
                                  : selected
                                    ? "border-[var(--navy-900)] bg-[var(--navy-900)] text-white"
                                    : "border-[var(--border)] bg-white text-[var(--navy-900)] hover:bg-[var(--bg-subtle)]",
                                isHighlighted && !selected && "ring-2 ring-[var(--gold-500)]"
                              )}
                            >
                              {formatTicketNumber(num)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected numbers chips across all ranges */}
                    {pickedNumbers.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pickedNumbers.map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => toggleNumber(num)}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--navy-900)]/20 bg-[var(--navy-900)]/5 px-2 py-1 text-xs font-semibold text-[var(--navy-900)] tabular-nums hover:bg-[var(--navy-900)]/10 cursor-pointer"
                          >
                            <span>{formatTicketNumber(num)}</span>
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">
                    {t("campaignDetail.totalPayable")}
                  </span>
                  <span className="text-xl font-bold text-[var(--navy-900)] tabular-nums">
                    {formatETB(totalPayableEtb)}
                  </span>
                </div>

                <Button
                  variant="accent"
                  size="lg"
                  disabled={effectiveCount <= 0}
                  onClick={handleBuyTickets}
                  className="w-full"
                >
                  {session.isAuthenticated
                    ? t("campaignDetail.proceedCheckout")
                    : t("campaignDetail.loginToContinue")}
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--emerald-600)]" aria-hidden="true" />
                  <span>{t("campaignDetail.eligibleTicketsOnly")}</span>
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile sticky bottom bar */}
      {isCampaignClosed ? (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-white/95 px-4 py-2.5 backdrop-blur-sm md:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--navy-900)]">
                {t("campaignDetail.closedResultTitle")}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                {t("status.closed")}
              </div>
            </div>
            <Button
              variant="primary"
              onClick={() => navigate({ name: "results" })}
              className="shrink-0"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>{t("card.seeResult")}</span>
            </Button>
          </div>
        </div>
      ) : !isSalesUnavailable ? (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-white/95 px-4 py-2.5 backdrop-blur-sm md:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-muted)]">
                {t("campaignDetail.totalPayable")}
              </div>
              <div className="text-base font-bold text-[var(--navy-900)] tabular-nums">
                {formatETB(totalPayableEtb)}
              </div>
            </div>
            <Button
              variant="accent"
              disabled={effectiveCount <= 0}
              onClick={handleBuyTickets}
              className="shrink-0"
            >
              {t("campaignDetail.proceedCheckout")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
