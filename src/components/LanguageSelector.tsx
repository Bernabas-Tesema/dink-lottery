import React from "react";
import { useTranslation } from "react-i18next";
import { setAppLanguage } from "../i18n";
import { cn } from "../lib/utils";
import type { LanguageCode } from "../types/lottery";

interface LanguageSelectorProps {
  tone?: "dark" | "light";
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  tone = "dark",
  className,
}) => {
  const { i18n, t } = useTranslation();
  const current: LanguageCode = i18n.language === "am" ? "am" : "en";

  const handleSelect = (lng: LanguageCode) => {
    setAppLanguage(lng);
  };

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className={cn(
        "inline-flex items-center rounded-[8px] p-1 border",
        tone === "dark"
          ? "border-white/20 bg-[var(--navy-950)]/50"
          : "border-[var(--border)] bg-[var(--bg-subtle)]",
        className
      )}
    >
      <button
        type="button"
        onClick={() => handleSelect("en")}
        aria-label={t("language.switchToEnglish")}
        aria-pressed={current === "en"}
        className={cn(
          "min-h-[36px] min-w-[40px] px-2.5 rounded-[6px] text-xs font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
          current === "en"
            ? tone === "dark"
              ? "bg-[var(--gold-500)] text-[var(--navy-900)]"
              : "bg-[var(--navy-900)] text-white"
            : tone === "dark"
              ? "text-white/85 hover:text-white"
              : "text-[var(--text-muted)] hover:text-[var(--navy-900)]"
        )}
      >
        {t("language.en")}
      </button>
      <button
        type="button"
        onClick={() => handleSelect("am")}
        aria-label={t("language.switchToAmharic")}
        aria-pressed={current === "am"}
        className={cn(
          "min-h-[36px] min-w-[40px] px-2.5 rounded-[6px] text-xs font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]",
          current === "am"
            ? tone === "dark"
              ? "bg-[var(--gold-500)] text-[var(--navy-900)]"
              : "bg-[var(--navy-900)] text-white"
            : tone === "dark"
              ? "text-white/85 hover:text-white"
              : "text-[var(--text-muted)] hover:text-[var(--navy-900)]"
        )}
      >
        {t("language.am")}
      </button>
    </div>
  );
};
