import React from "react";
import { useTranslation } from "react-i18next";
import { cn } from "../lib/utils";

interface ProgressBarProps {
  confirmed: number;
  reserved?: number;
  total: number;
  tone?: "gold" | "emerald";
  showReservedNote?: boolean;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  confirmed,
  reserved = 0,
  total,
  tone = "emerald",
  showReservedNote = false,
  className,
}) => {
  const { t } = useTranslation();
  const safeTotal = Math.max(1, total);
  const clampedConfirmed = Math.min(safeTotal, Math.max(0, confirmed));
  const pct = Math.round((clampedConfirmed / safeTotal) * 100);
  const remaining = Math.max(0, safeTotal - clampedConfirmed - reserved);

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[var(--text)] tabular-nums">
          {t("card.soldProgress", {
            sold: clampedConfirmed.toLocaleString("en-US"),
            total: safeTotal.toLocaleString("en-US"),
          })}
        </span>
        <span className="font-semibold text-[var(--navy-900)] tabular-nums">{pct}%</span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={clampedConfirmed}
        aria-valuemin={0}
        aria-valuemax={safeTotal}
        aria-label={t("card.soldProgress", {
          sold: clampedConfirmed,
          total: safeTotal,
        })}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--border)]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 ease-out",
            tone === "gold" ? "bg-[var(--gold-500)]" : "bg-[var(--emerald-600)]"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] tabular-nums">
        <span>{t("card.remainingCount", { remaining: remaining.toLocaleString("en-US") })}</span>
        {showReservedNote && reserved > 0 ? (
          <span>{t("card.reservedCount", { reserved: reserved.toLocaleString("en-US") })}</span>
        ) : null}
      </div>
    </div>
  );
};
