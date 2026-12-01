import React from "react";
import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../lib/utils";

interface CountdownProps {
  targetUtc: string;
  serverNowMs: number;
  compact?: boolean;
  className?: string;
}

export const Countdown: React.FC<CountdownProps> = ({
  targetUtc,
  serverNowMs,
  compact = false,
  className,
}) => {
  const { t } = useTranslation();
  const targetMs = new Date(targetUtc).getTime();
  const diffMs = Math.max(0, targetMs - serverNowMs);
  const isClosed = diffMs <= 0;
  const isUnder24h = !isClosed && diffMs < 24 * 60 * 60 * 1000;

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (isClosed) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]",
          className
        )}
      >
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t("countdown.closed")}</span>
      </div>
    );
  }

  const segments = [
    { value: String(days).padStart(2, "0"), label: t("countdown.days") },
    { value: String(hours).padStart(2, "0"), label: t("countdown.hours") },
    { value: String(minutes).padStart(2, "0"), label: t("countdown.min") },
    { value: String(seconds).padStart(2, "0"), label: t("countdown.sec") },
  ];

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[var(--text-muted)]">{t("card.closesIn")}</span>
        {isUnder24h ? (
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--warning-700)]">
            <Clock className="h-3 w-3 text-[var(--warning-600)]" aria-hidden="true" />
            {t("countdown.under24h")}
          </span>
        ) : null}
      </div>

      <div
        className="grid grid-cols-4 gap-1.5"
        aria-label={`${days}d ${hours}h ${minutes}m ${seconds}s`}
      >
        {segments.map((seg) => (
          <div
            key={seg.label}
            className={cn(
              "flex flex-col items-center justify-center rounded-[8px] px-1.5 text-white tabular-nums transition-colors duration-150",
              compact ? "py-1.5" : "py-2",
              isUnder24h
                ? "bg-[var(--warning-600)]"
                : "bg-[var(--navy-900)]"
            )}
          >
            <span className={cn("font-bold leading-none", compact ? "text-sm" : "text-base")}>
              {seg.value}
            </span>
            <span className="mt-1 text-[11px] font-medium leading-none text-white/85">
              {seg.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
