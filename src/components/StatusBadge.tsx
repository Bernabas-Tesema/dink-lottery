import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  FileQuestion,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../lib/utils";
import type { StatusKind } from "../types/lottery";

export type BadgeStatusKey =
  | StatusKind
  | "uploaded"
  | "pending_approval"
  | "licenseVerified"
  | "verifiedPhone";

interface StatusStyleConfig {
  bg: string;
  text: string;
  iconColor: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const STATUS_MAP: Record<BadgeStatusKey, StatusStyleConfig> = {
  active: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: CheckCircle2,
  },
  approved: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: CheckCircle2,
  },
  paid: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: CheckCircle2,
  },
  verified: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: ShieldCheck,
  },
  licenseVerified: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: ShieldCheck,
  },
  verifiedPhone: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: ShieldCheck,
  },
  completed: {
    bg: "bg-[var(--emerald-100)]",
    text: "text-[var(--emerald-700)]",
    iconColor: "text-[var(--emerald-600)]",
    Icon: CheckCircle2,
  },
  pending: {
    bg: "bg-[var(--warning-100)]",
    text: "text-[var(--warning-700)]",
    iconColor: "text-[var(--warning-600)]",
    Icon: Clock,
  },
  under_review: {
    bg: "bg-[var(--warning-100)]",
    text: "text-[var(--warning-700)]",
    iconColor: "text-[var(--warning-600)]",
    Icon: Clock,
  },
  pending_approval: {
    bg: "bg-[var(--warning-100)]",
    text: "text-[var(--warning-700)]",
    iconColor: "text-[var(--warning-600)]",
    Icon: Clock,
  },
  expiring_soon: {
    bg: "bg-[var(--warning-100)]",
    text: "text-[var(--warning-700)]",
    iconColor: "text-[var(--warning-600)]",
    Icon: AlertTriangle,
  },
  awaiting_draw: {
    bg: "bg-[var(--warning-100)]",
    text: "text-[var(--warning-700)]",
    iconColor: "text-[var(--warning-600)]",
    Icon: Clock,
  },
  reserved: {
    bg: "bg-[var(--info-100)]",
    text: "text-[var(--info-700)]",
    iconColor: "text-[var(--info-600)]",
    Icon: Clock,
  },
  additional_docs: {
    bg: "bg-[var(--info-100)]",
    text: "text-[var(--info-700)]",
    iconColor: "text-[var(--info-600)]",
    Icon: FileQuestion,
  },
  uploaded: {
    bg: "bg-[var(--info-100)]",
    text: "text-[var(--info-700)]",
    iconColor: "text-[var(--info-600)]",
    Icon: FileQuestion,
  },
  submitted: {
    bg: "bg-[var(--info-100)]",
    text: "text-[var(--info-700)]",
    iconColor: "text-[var(--info-600)]",
    Icon: Clock,
  },
  rejected: {
    bg: "bg-[var(--danger-100)]",
    text: "text-[var(--danger-700)]",
    iconColor: "text-[var(--danger-600)]",
    Icon: XCircle,
  },
  expired: {
    bg: "bg-[var(--danger-100)]",
    text: "text-[var(--danger-700)]",
    iconColor: "text-[var(--danger-600)]",
    Icon: XCircle,
  },
  revoked: {
    bg: "bg-[var(--danger-100)]",
    text: "text-[var(--danger-700)]",
    iconColor: "text-[var(--danger-600)]",
    Icon: XCircle,
  },
  failed: {
    bg: "bg-[var(--danger-100)]",
    text: "text-[var(--danger-700)]",
    iconColor: "text-[var(--danger-600)]",
    Icon: XCircle,
  },
  restricted: {
    bg: "bg-[var(--danger-100)]",
    text: "text-[var(--danger-700)]",
    iconColor: "text-[var(--danger-600)]",
    Icon: Lock,
  },
  draft: {
    bg: "bg-[#EEF1F6]",
    text: "text-[#3E4756]",
    iconColor: "text-[#5B6472]",
    Icon: CircleDashed,
  },
  closed: {
    bg: "bg-[#EEF1F6]",
    text: "text-[#3E4756]",
    iconColor: "text-[#5B6472]",
    Icon: Lock,
  },
};

interface StatusBadgeProps {
  status: BadgeStatusKey;
  label?: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  className,
}) => {
  const { t } = useTranslation();
  const cfg = STATUS_MAP[status] || STATUS_MAP.draft;
  const Icon = cfg.Icon;
  const resolvedLabel = label || t(`status.${status}`);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap shrink-0",
        cfg.bg,
        cfg.text,
        className
      )}
    >
      <Icon className={cn("h-3.5 w-3.5 shrink-0", cfg.iconColor)} aria-hidden={true} />
      <span>{resolvedLabel}</span>
    </span>
  );
};
