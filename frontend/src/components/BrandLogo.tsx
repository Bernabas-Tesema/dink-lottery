import React from "react";
import { cn } from "../lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  tone?: "gold" | "navy";
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "md",
  tone = "gold",
  className,
}) => {
  const sizes = {
    sm: "h-7 w-7 rounded-[7px] text-xs",
    md: "h-9 w-9 rounded-[8px] text-sm",
    lg: "h-12 w-12 rounded-[10px] text-lg",
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight select-none",
        sizes[size],
        tone === "gold"
          ? "bg-[var(--gold-500)] text-[var(--navy-900)] shadow-sm ring-1 ring-white/20"
          : "bg-[var(--navy-900)] text-[var(--gold-500)] shadow-sm ring-1 ring-[var(--gold-500)]/40",
        className
      )}
    >
      <span className="leading-none">KO</span>
    </span>
  );
};
