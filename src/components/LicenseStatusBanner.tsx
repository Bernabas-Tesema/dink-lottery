import React from "react";
import { AlertTriangle, Clock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn, daysUntil, formatDateOnly } from "../lib/utils";
import type { LanguageCode, OrganizerStore } from "../types/lottery";
import { StatusBadge } from "./StatusBadge";
import { Button } from "./ui/Button";

export type BannerMode = "valid" | "expiring" | "restricted" | "pending_approval";

interface LicenseStatusBannerProps {
  store: OrganizerStore;
  modeOverride?: BannerMode;
  serverNowMs: number;
  onActionClick?: () => void;
  className?: string;
}

export const LicenseStatusBanner: React.FC<LicenseStatusBannerProps> = ({
  store,
  modeOverride,
  serverNowMs,
  onActionClick,
  className,
}) => {
  const { i18n, t } = useTranslation();
  const lang: LanguageCode = i18n.language === "am" ? "am" : "en";

  const remainingDays = daysUntil(store.licenseExpiryUtc, serverNowMs);
  const resolvedMode: BannerMode =
    modeOverride ||
    (store.licenseStatus === "expired" ||
    store.licenseStatus === "revoked" ||
    store.status === "restricted"
      ? "restricted"
      : store.status === "pending_approval" ||
          store.status === "under_review" ||
          store.status === "additional_docs"
        ? "pending_approval"
        : remainingDays <= 30
          ? "expiring"
          : "valid");

  const expiryFormatted = formatDateOnly(store.licenseExpiryUtc, lang);
  const authority = store.issuingAuthority[lang];

  const config = {
    valid: {
      container: "border-[var(--emerald-600)]/30 bg-[var(--emerald-100)]/55",
      Icon: ShieldCheck,
      iconColor: "text-[var(--emerald-600)]",
      badge: "active" as const,
      title: t("storeDashboard.bannerValidTitle"),
      body: t("storeDashboard.bannerValidBody", {
        license: store.licenseNumber,
        authority,
        expiry: expiryFormatted,
      }),
    },
    expiring: {
      container: "border-[var(--warning-600)]/35 bg-[var(--warning-100)]/70",
      Icon: AlertTriangle,
      iconColor: "text-[var(--warning-600)]",
      badge: "expiring_soon" as const,
      title: t("storeDashboard.bannerExpiringTitle", {
        days: Math.max(1, remainingDays > 30 ? 18 : remainingDays),
      }),
      body: t("storeDashboard.bannerExpiringBody", {
        license: store.licenseNumber,
        expiry: expiryFormatted,
      }),
    },
    restricted: {
      container: "border-[var(--danger-600)]/35 bg-[var(--danger-100)]/70",
      Icon: ShieldAlert,
      iconColor: "text-[var(--danger-600)]",
      badge: "restricted" as const,
      title: t("storeDashboard.bannerRestrictedTitle"),
      body: t("storeDashboard.bannerRestrictedBody"),
    },
    pending_approval: {
      container: "border-[var(--warning-600)]/35 bg-[var(--warning-100)]/70",
      Icon: Clock,
      iconColor: "text-[var(--warning-600)]",
      badge: "pending_approval" as const,
      title: t("storeDashboard.bannerPendingTitle"),
      body: t("storeDashboard.bannerPendingBody"),
    },
  }[resolvedMode];

  const Icon = config.Icon;

  return (
    <section
      aria-label={config.title}
      className={cn(
        "rounded-[12px] border p-4 sm:p-5 transition-colors duration-150",
        config.container,
        className
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0 rounded-[8px] bg-white p-2 shadow-sm">
            <Icon className={cn("h-5 w-5", config.iconColor)} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[var(--navy-900)]">
                {config.title}
              </h2>
              <StatusBadge status={config.badge} />
            </div>
            <p className="max-w-3xl text-sm text-[var(--text)] leading-relaxed">
              {config.body}
            </p>
          </div>
        </div>

        {(resolvedMode === "expiring" || resolvedMode === "restricted") &&
        onActionClick ? (
          <Button
            variant={resolvedMode === "restricted" ? "destructive" : "primary"}
            onClick={onActionClick}
            className="shrink-0"
          >
            {t("storeDashboard.renewLicenseCta")}
          </Button>
        ) : null}
      </div>
    </section>
  );
};
