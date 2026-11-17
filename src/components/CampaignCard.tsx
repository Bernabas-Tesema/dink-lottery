import React, { useState } from "react";
import { Award, ImageOff, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppState } from "../context/AppStateContext";
import { cn, formatETB } from "../lib/utils";
import type { Campaign, LanguageCode } from "../types/lottery";
import { Countdown } from "./Countdown";
import { StatusBadge } from "./StatusBadge";
import { Button } from "./ui/Button";

interface CampaignCardProps {
  campaign: Campaign;
  serverNowMs: number;
  onSelect: (campaignId: string) => void;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({
  campaign,
  serverNowMs,
  onSelect,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";
  const { categories, navigate, organizersFeatureEnabled, platformTitle } = useAppState();
  const [imgError, setImgError] = useState(false);

  const title = campaign.title[lang];
  const organizer = campaign.organizerName[lang];
  const matchedCategory = categories.find((c) => c.id === campaign.category);
  const categoryLabel = matchedCategory
    ? matchedCategory.label[lang]
    : campaign.category;
  const locationLabel = campaign.location[lang];
  const isTimeClosed = new Date(campaign.endsAtUtc).getTime() <= serverNowMs;
  const isClosed =
    campaign.status === "closed" ||
    campaign.status === "completed" ||
    isTimeClosed;
  const isLicenseRestricted =
    !isClosed &&
    (campaign.organizerLicenseStatus === "expired" ||
      campaign.organizerLicenseStatus === "revoked");

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-[var(--border)] bg-white shadow-sm transition-[transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:shadow-md">
      {/* 16:10 real photographic WebP or Admin-uploaded equipment image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--navy-900)]">
        {!imgError ? (
          campaign.customImageUrl ? (
            <img
              src={campaign.customImageUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <img
              src={`${campaign.imageBase}.webp`}
              srcSet={`${campaign.imageBase}-480.webp 480w, ${campaign.imageBase}.webp 800w`}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              alt={title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
            />
          )
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--navy-900)] px-4 text-center text-white/80">
            <ImageOff className="h-6 w-6 text-[var(--gold-500)]" aria-hidden="true" />
            <span className="text-xs font-medium line-clamp-2">{title}</span>
          </div>
        )}
      </div>

      {/* Card body (no declared prize value or sold ticket count shown to customers) */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-[var(--text-muted)]">
            {categoryLabel} · {locationLabel}
          </span>
          <span
            className={cn(
              "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
              campaign.ownership === "platform"
                ? "bg-[var(--gold-100)] text-[var(--gold-700)]"
                : "bg-[var(--bg-subtle)] text-[var(--navy-700)] border border-[var(--border)]"
            )}
          >
            {campaign.ownership === "platform"
              ? platformTitle[lang]
              : t("card.storeBadge")}
          </span>
        </div>

        <h3 className="line-clamp-2 min-h-[3rem] text-lg font-semibold leading-snug text-[var(--navy-900)]">
          <button
            type="button"
            onClick={() => onSelect(campaign.id)}
            className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)] rounded cursor-pointer"
          >
            {title}
          </button>
        </h3>

        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          {organizersFeatureEnabled ? (
            <button
              type="button"
              onClick={() =>
                navigate({
                  name: "organizer",
                  storeId: campaign.storeId || "platform",
                })
              }
              className="inline-flex items-center gap-1 truncate font-medium text-[var(--navy-700)] hover:underline cursor-pointer rounded"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--emerald-600)]" aria-hidden="true" />
              <span className="truncate">{organizer}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 truncate">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--emerald-600)]" aria-hidden="true" />
              <span className="truncate">{organizer}</span>
            </span>
          )}
          {isClosed ? (
            <StatusBadge status="closed" />
          ) : isLicenseRestricted ? (
            <StatusBadge status="expired" />
          ) : null}
        </div>

        {/* Ticket Price */}
        <div className="flex items-center justify-between rounded-[8px] bg-[var(--bg-subtle)] px-3.5 py-2.5">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {t("campaignDetail.ticketPriceLabel")}
          </span>
          <span className="text-base font-bold text-[var(--navy-900)] tabular-nums">
            {formatETB(campaign.ticketPriceEtb)}
          </span>
        </div>

        {/* Server-synced countdown */}
        <Countdown targetUtc={campaign.endsAtUtc} serverNowMs={serverNowMs} compact />

        {/* Primary CTA */}
        <div className="mt-auto pt-1">
          {isClosed ? (
            <Button
              variant="secondary"
              onClick={() => navigate({ name: "results" })}
              className="w-full"
            >
              <Award className="h-4 w-4 text-[var(--gold-700)]" aria-hidden="true" />
              <span>{t("card.seeResult")}</span>
            </Button>
          ) : (
            <Button
              variant={isLicenseRestricted ? "secondary" : "primary"}
              onClick={() => onSelect(campaign.id)}
              className="w-full"
            >
              {isLicenseRestricted ? t("card.salesPaused") : t("card.buyTickets")}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
};
